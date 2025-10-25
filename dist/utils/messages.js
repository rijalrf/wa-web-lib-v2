import { jidNormalizedUser } from "@whiskeysockets/baileys";
export const extractText = (msg) => {
    const m = msg?.message;
    if (!m)
        return "";
    const unwrap = (x) => x?.message || x;
    const m1 = unwrap(m.ephemeralMessage) || unwrap(m.viewOnceMessageV2) || m;
    const t1 = m1.conversation ||
        m1.extendedTextMessage?.text ||
        m1.imageMessage?.caption ||
        m1.videoMessage?.caption;
    if (t1)
        return t1;
    const t2 = m1.buttonsResponseMessage?.selectedDisplayText ||
        m1.templateButtonReplyMessage?.selectedDisplayText ||
        m1.listResponseMessage?.singleSelectReply?.selectedRowId ||
        m1.interactiveResponseMessage?.body?.text ||
        m1.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
    if (typeof t2 === "string")
        return t2;
    try {
        if (t2) {
            const parsed = JSON.parse(t2);
            return (parsed?.text || parsed?.id || parsed?.payload || JSON.stringify(parsed));
        }
    }
    catch (err) {
        // ignore JSON parse errors
    }
    return "";
};
export const isGroupJid = (jid) => typeof jid === "string" && jid.endsWith("@g.us");
export const isGroupJidStrict = (jid) => typeof jid === "string" && /@g\.us$/.test(jid);
export const getMentionedJids = (msg) => {
    const ci = msg?.message?.extendedTextMessage?.contextInfo ||
        msg?.message?.imageMessage?.contextInfo ||
        msg?.message?.videoMessage?.contextInfo ||
        msg?.message?.documentMessage?.contextInfo ||
        msg?.message?.stickerMessage?.contextInfo ||
        {};
    const mentions = ci?.mentionedJid || [];
    return Array.isArray(mentions)
        ? mentions.map((j) => jidNormalizedUser(String(j || "")))
        : [];
};
export const isMentioningMe = (msg, myJid) => {
    if (!myJid)
        return false;
    const me = jidNormalizedUser(String(myJid));
    return getMentionedJids(msg).includes(me);
};
export const normalizePrivateToJid = (input) => {
    let s = String(input || "").trim();
    if (!s)
        return null;
    if (s.endsWith("@s.whatsapp.net"))
        return jidNormalizedUser(s);
    s = s.replace(/[^\d]/g, "");
    if (s.startsWith("0"))
        s = "62" + s.slice(1);
    if (!/^62\d{6,15}$/.test(s))
        return null;
    return jidNormalizedUser(`${s}@s.whatsapp.net`);
};
