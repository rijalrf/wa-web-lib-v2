import { Writable } from "node:stream";
import { inspect } from "node:util";
import pino from "pino";
const levelLabels = {
    10: "TRACE",
    20: "DEBUG",
    30: "INFO",
    40: "WARN",
    50: "ERROR",
    60: "FATAL",
};
const ignoredFields = new Set(["time", "level", "pid", "hostname", "msg"]);
const formatValue = (value) => {
    if (typeof value === "string")
        return value;
    return inspect(value, { colors: false, depth: 4, breakLength: 100 });
};
const formatLogLine = (chunk) => {
    try {
        const data = JSON.parse(chunk);
        const timestamp = data.time
            ? new Date(Number(data.time)).toISOString()
            : new Date().toISOString();
        const level = levelLabels[data.level] || String(data.level || "");
        const extras = Object.keys(data)
            .filter((key) => !ignoredFields.has(key))
            .map((key) => `${key}=${formatValue(data[key])}`)
            .join(" ");
        const message = data.msg ? String(data.msg) : "";
        const parts = [message, extras].filter(Boolean).join(" | ");
        return `[${timestamp}] ${level.padEnd(5)} ${parts}`.trim();
    }
    catch {
        return chunk.trim();
    }
};
const prettyStream = new Writable({
    write(chunk, _encoding, callback) {
        const line = formatLogLine(chunk.toString());
        process.stdout.write(`${line}\n`);
        callback();
    },
});
export const logger = pino({
    level: process.env.LOG_LEVEL || "info",
    base: null,
    timestamp: pino.stdTimeFunctions.epochTime,
}, prettyStream);
export default logger;
