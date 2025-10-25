import makeWASocket, { DisconnectReason, fetchLatestBaileysVersion, jidNormalizedUser, useMultiFileAuthState, } from "@whiskeysockets/baileys";
import QRTerminal from "qrcode-terminal";
import { env } from "../config/env.js";
import logger from "../logger.js";
import { ensureDir, forceRemoveDir } from "../utils/fs-extra.js";
import nowWIB from "../utils/time.js";
import { getSystemStats } from "../utils/system.js";
import { extractText, isGroupJid, isMentioningMe } from "../utils/messages.js";
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
class WhatsAppService {
    constructor(config) {
        this.config = config;
        this.sock = null;
        this.isReady = false;
        this.lastQR = "";
        this.starting = false;
        this.reconnectTimer = null;
        this.announcedBoot = false;
    }
    get snapshot() {
        return {
            isReady: this.isReady,
            starting: this.starting,
            lastQR: this.lastQR,
        };
    }
    async start() {
        if (this.starting)
            return;
        this.starting = true;
        try {
            await ensureDir(this.config.sessionDir);
            const { state, saveCreds } = await useMultiFileAuthState(this.config.sessionDir);
            const { version, isLatest } = await fetchLatestBaileysVersion();
            logger.info({ version, isLatest }, "Using WhatsApp Web version");
            this.sock = makeWASocket({
                version,
                auth: state,
                printQRInTerminal: false,
                browser: ["Windows", "Chrome", "120.0.0"],
                markOnlineOnConnect: false,
                syncFullHistory: false,
                logger,
                connectTimeoutMs: 30_000,
                keepAliveIntervalMs: 10_000,
            });
            this.sock.ev.on("creds.update", saveCreds);
            this.sock.ev.on("connection.update", (update) => this.handleConnectionUpdate(update));
            this.sock.ev.on("messages.upsert", (event) => this.handleIncomingMessage(event.messages?.[0]));
        }
        catch (error) {
            this.starting = false;
            logger.error({ error }, "Failed to start WhatsApp socket");
            this.scheduleReconnect(() => this.start(), 2000);
            throw error;
        }
    }
    async sendMessage(jid, content) {
        return this.sendSafe(jid, content);
    }
    async logout() {
        await this.closeSocketGracefully();
        this.lastQR = "";
        this.isReady = false;
        this.starting = false;
        this.scheduleReconnect(() => this.start(), 300);
    }
    async resetSession() {
        await this.closeSocketGracefully();
        await forceRemoveDir(this.config.sessionDir);
        await ensureDir(this.config.sessionDir);
        this.lastQR = "";
        this.isReady = false;
        this.starting = false;
        this.announcedBoot = false;
        this.scheduleReconnect(() => this.start(), 300);
    }
    async shutdown() {
        await this.closeSocketGracefully();
        this.isReady = false;
        this.starting = false;
    }
    async waitForReady(timeoutMs = 15_000) {
        if (this.isReady && this.sock)
            return;
        const start = Date.now();
        while (!this.isReady && Date.now() - start < timeoutMs) {
            await delay(200);
        }
        if (!this.isReady || !this.sock) {
            throw new Error("not-ready-timeout");
        }
    }
    scheduleReconnect(fn, ms = 1500) {
        if (this.reconnectTimer)
            clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            fn();
        }, ms);
    }
    async sendSafe(jid, content) {
        try {
            await this.waitForReady();
            return await this.sock.sendMessage(jid, content);
        }
        catch (error) {
            const msg = String(error?.message || error);
            if (msg.includes("Connection Closed") || msg.includes("Sock is closed")) {
                logger.warn("Send failed: connection closed. Waiting & retrying once…");
                await this.waitForReady();
                return await this.sock.sendMessage(jid, content);
            }
            throw error;
        }
    }
    async handleConnectionUpdate(update) {
        const { connection, lastDisconnect, qr } = update;
        if (qr) {
            this.lastQR = qr;
            console.clear();
            console.log("Scan QR di WhatsApp > Perangkat Tertaut:");
            QRTerminal.generate(qr, { small: false });
            logger.info("QR updated — buka /qr untuk scan.");
        }
        if (connection === "open") {
            this.isReady = true;
            this.lastQR = "";
            this.starting = false;
            logger.info("WA connected ✅");
            if (!this.announcedBoot) {
                this.announcedBoot = true;
                this.announceUp().catch((error) => logger.warn({ error }, "announceUp error"));
            }
            return;
        }
        if (connection === "close") {
            this.isReady = false;
            this.starting = false;
            const code = lastDisconnect?.error?.output?.statusCode ??
                lastDisconnect?.error?.status ??
                lastDisconnect?.error?.code;
            const reason = lastDisconnect?.error?.reason || lastDisconnect?.error;
            logger.warn({ code, reason }, "Connection closed");
            const loggedOut = code === DisconnectReason.loggedOut ||
                lastDisconnect?.error?.output?.statusCode === DisconnectReason.loggedOut ||
                String(reason || "")
                    .toLowerCase()
                    .includes("logged out");
            if (loggedOut) {
                logger.warn("Detected LOGGED OUT — resetting session dir…");
                try {
                    await this.closeSocketGracefully();
                    await forceRemoveDir(this.config.sessionDir);
                    await ensureDir(this.config.sessionDir);
                }
                catch (error) {
                    logger.error({ error }, "Failed to reset session dir");
                }
            }
            this.scheduleReconnect(() => this.start(), 1500);
        }
    }
    async handleIncomingMessage(message) {
        if (!message || message.key.fromMe)
            return;
        const from = message.key.remoteJid;
        const pushName = message.pushName || "";
        const text = (extractText(message) || "").trim();
        const lower = text.toLowerCase();
        logger.info({ from, pushName, text }, "Incoming message");
        if (this.config.n8nIncomingUrl && text) {
            try {
                await fetch(this.config.n8nIncomingUrl, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Webhook-Token": this.config.webhookToken,
                    },
                    body: JSON.stringify({
                        from,
                        text,
                        pushName,
                        messageId: message.key.id,
                        timestamp: (message.messageTimestamp || 0) * 1000,
                        isGroup: from?.endsWith("@g.us"),
                    }),
                });
            }
            catch (error) {
                logger.warn({ error }, "Gagal POST ke n8n");
            }
        }
        if (!text || !from)
            return;
        if (isGroupJid(from)) {
            const myJid = this.sock?.user?.id;
            const iAmMentioned = isMentioningMe(message, myJid);
            let fallbackMention = false;
            if (this.config.fallbackTextMention && !iAmMentioned && text) {
                const bare = jidNormalizedUser(String(myJid || ""));
                const myMsisdn = bare.split("@")[0];
                const last7 = myMsisdn.slice(-7);
                const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
                fallbackMention =
                    new RegExp(esc(last7)).test(text) || /\b(bot|wa-?bot)\b/i.test(text);
            }
            if (!iAmMentioned && !fallbackMention)
                return;
        }
        try {
            if (lower === "ping")
                return await this.sendText(from, "pong ✅");
            if (["menu", "!help", "help"].includes(lower)) {
                return await this.sendText(from, [
                    "📋 *Menu Perintah*",
                    "- `ping` → tes bot",
                    "- `info` → info singkat",
                    "- `waktu` → jam server",
                    "- `id` → JID kamu",
                    "- `balas <teks>` → bot membalas teks",
                    "- `foto <url>` → kirim gambar dari URL",
                    "",
                    "Catatan: di *grup*, bot hanya merespons jika *di-mention*.",
                ].join("\n"));
            }
            if (lower === "info") {
                return await this.sendText(from, `👋 Hai *${pushName || "teman"}*!\nBot ini berjalan pakai Baileys (WA Web).\nKetik *menu* untuk lihat perintah.`);
            }
            if (lower === "waktu") {
                return await this.sendText(from, `⏰ ${nowWIB()} (WIB)`);
            }
            if (lower === "id") {
                return await this.sendText(from, `🆔 JID kamu: ${from}`);
            }
            if (lower.startsWith("balas ")) {
                const reply = text.slice(6).trim();
                if (reply)
                    return await this.sendText(from, reply);
            }
            if (lower.startsWith("foto ")) {
                const url = text.slice(5).trim();
                if (!/^https?:\/\//i.test(url)) {
                    return await this.sendText(from, "❌ URL tidak valid. Contoh: foto https://picsum.photos/600");
                }
                const resp = await fetch(url);
                if (!resp.ok) {
                    return await this.sendText(from, `❌ Gagal ambil gambar: ${resp.status} ${resp.statusText}`);
                }
                const buffer = Buffer.from(await resp.arrayBuffer());
                await this.delayHuman();
                return await this.sock?.sendMessage(from, {
                    image: buffer,
                    caption: `📷 dari URL: ${url}`,
                });
            }
        }
        catch (error) {
            logger.error({ error }, "Gagal memproses pesan masuk");
        }
    }
    async closeSocketGracefully() {
        try {
            await this.sock?.logout?.().catch(() => { });
        }
        catch {
            // ignore
        }
        try {
            await this.sock?.ws?.close?.();
        }
        catch {
            // ignore
        }
        this.sock = null;
    }
    async announceUp() {
        const stats = await getSystemStats();
        const lines = [
            `✅ *Server Status*`,
            `──────────────────`,
            `📡 Server  : ${this.config.serverName}`,
            `🕒 Waktu   : ${nowWIB()} (WIB)`,
            `⚙️ Status  : Connected`,
            `──────────────────`,
        ];
        if (stats?.cpu) {
            lines.push(`🧠 CPU     : ${stats.cpu.cores} core | load ${stats.cpu.load}`);
        }
        if (stats?.memory) {
            lines.push(`💾 Memory  : ${stats.memory.used} / ${stats.memory.total}`);
        }
        if (stats?.storage) {
            lines.push(`🗄️ Storage : ${stats.storage.used} / ${stats.storage.total}`);
        }
        const msg = `${lines.join("\n")}\n──────────────────`;
        const targets = [this.config.upPrivate, this.config.upGroup].filter(Boolean);
        for (const jid of targets) {
            try {
                await this.sendSafe(jid, { text: msg });
            }
            catch (error) {
                logger.warn({ jid, error }, "announceUp failed");
            }
        }
    }
    async sendText(jid, text) {
        await this.delayHuman();
        return this.sock?.sendMessage(jid, { text });
    }
    async delayHuman(min = 300, max = 1200) {
        const ms = Math.floor(Math.random() * (max - min + 1)) + min;
        await delay(ms);
    }
}
export const waService = new WhatsAppService(env);
export default waService;
