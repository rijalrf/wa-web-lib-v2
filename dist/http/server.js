import express from "express";
import QR from "qrcode";
import { jidNormalizedUser } from "@whiskeysockets/baileys";
import env from "../config/env.js";
import logger from "../logger.js";
import waService from "../services/whatsapp.js";
import { isGroupJidStrict, normalizePrivateToJid, } from "../utils/messages.js";
export const createApp = () => {
    const app = express();
    app.use(express.json());
    app.get("/health", (_, res) => res.json({ ok: true, ready: waService.snapshot.isReady }));
    app.get("/qr", async (_, res) => {
        try {
            const { isReady, lastQR, starting } = waService.snapshot;
            if (isReady)
                return res.status(200).send("Sudah tersambung. Tidak ada QR.");
            if (!lastQR) {
                if (!starting) {
                    waService.start().catch((error) => logger.error({ error }, "startWA re-run from /qr failed"));
                }
                return res.status(202).send("Menunggu QR, coba lagi sebentar…");
            }
            const svg = await QR.toString(lastQR, { type: "svg", margin: 2 });
            res.setHeader("Content-Type", "image/svg+xml");
            return res.send(svg);
        }
        catch (error) {
            return res.status(500).send("Gagal merender QR");
        }
    });
    app.get("/sendText", async (req, res) => {
        try {
            let to = String(req.query.to || "").trim();
            const text = String(req.query.text || "");
            if (!to || !text) {
                return res.status(400).json({ ok: false, error: "to & text required" });
            }
            to = to.replace(/[^\d]/g, "");
            if (!to.startsWith("62")) {
                return res.status(400).json({
                    ok: false,
                    error: "Gunakan format MSISDN Indonesia, mis: 62812xxxxxxx",
                });
            }
            const jid = `${to}@s.whatsapp.net`;
            await waService.sendMessage(jid, { text });
            return res.json({ ok: true });
        }
        catch (error) {
            logger.error({ error }, "sendText error");
            return res.status(500).json({
                ok: false,
                error: String(error?.message || error),
                ready: waService.snapshot.isReady,
            });
        }
    });
    app.post("/send-private", async (req, res) => {
        try {
            const auth = String(req.headers["authorization"] || "");
            if (env.sendToken && auth !== `Bearer ${env.sendToken}`) {
                return res.status(401).json({ ok: false, error: "unauthorized" });
            }
            const { to, text } = req.body || {};
            if (!to || !text) {
                return res.status(400).json({ ok: false, error: "to & text required" });
            }
            const jid = normalizePrivateToJid(String(to));
            if (!jid) {
                return res.status(400).json({
                    ok: false,
                    error: "Format nomor tidak valid. Contoh: 62812xxxx atau 62812xxxx@s.whatsapp.net",
                });
            }
            await waService.sendMessage(jid, { text });
            return res.json({ ok: true, jid });
        }
        catch (error) {
            logger.error({ error }, "/send-private failed");
            return res.status(500).json({
                ok: false,
                error: String(error?.message || error),
            });
        }
    });
    app.post("/send-group", async (req, res) => {
        try {
            const auth = String(req.headers["authorization"] || "");
            if (env.sendToken && auth !== `Bearer ${env.sendToken}`) {
                return res.status(401).json({ ok: false, error: "unauthorized" });
            }
            const { gid, text, mentions } = req.body || {};
            if (!gid || !text) {
                return res.status(400).json({ ok: false, error: "gid & text required" });
            }
            if (!isGroupJidStrict(String(gid))) {
                return res.status(400).json({
                    ok: false,
                    error: "gid harus JID group (akhiri dengan @g.us)",
                });
            }
            const payload = { text };
            if (Array.isArray(mentions) && mentions.length) {
                payload.mentions = mentions.map((m) => jidNormalizedUser(String(m)));
            }
            await waService.sendMessage(String(gid), payload);
            return res.json({
                ok: true,
                gid,
                mentioned: Array.isArray(mentions) ? mentions.length : 0,
            });
        }
        catch (error) {
            logger.error({ error }, "/send-group failed");
            return res.status(500).json({
                ok: false,
                error: String(error?.message || error),
            });
        }
    });
    app.post("/logout", async (_, res) => {
        try {
            await waService.logout();
            return res.json({
                ok: true,
                message: "Logged out. Open /qr to scan new code.",
            });
        }
        catch (error) {
            return res.status(500).json({ ok: false, error: String(error) });
        }
    });
    app.post("/reset-session", async (_, res) => {
        try {
            await waService.resetSession();
            return res.json({ ok: true, message: "Session cleared. Reload /qr to scan." });
        }
        catch (error) {
            return res.status(500).json({ ok: false, error: String(error) });
        }
    });
    return app;
};
export default createApp;
