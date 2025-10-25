import { statfs } from "fs/promises";
import os from "os";
import logger from "../logger.js";

export const formatBytes = (bytes: number) => {
  if (!Number.isFinite(bytes)) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let value = bytes;
  let i = 0;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  const fixed = value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(2);
  return `${fixed} ${units[i]}`;
};

export interface SystemStats {
  memory: { used: string; total: string };
  cpu: { cores: number; load: string };
  storage?: { used: string; total: string } | null;
}

export const getSystemStats = async (): Promise<SystemStats> => {
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const stats: SystemStats = {
    memory: {
      used: formatBytes(totalMem - freeMem),
      total: formatBytes(totalMem),
    },
    cpu: {
      cores: os.cpus()?.length || 1,
      load: (os.loadavg?.()[0] ?? 0).toFixed(2),
    },
    storage: null,
  };

  try {
    const info = await statfs("/usr/src/app");
    const blockSize = Number(info.bsize) || 0;
    const totalBlocks = Number(info.blocks) || 0;
    const freeBlocks = Number(info.bfree) || 0;
    const totalBytes = blockSize * totalBlocks;
    const usedBytes = totalBytes - blockSize * freeBlocks;
    stats.storage = {
      used: formatBytes(usedBytes),
      total: formatBytes(totalBytes),
    };
  } catch (err) {
    logger.warn({ err }, "Failed to read storage stats");
  }

  return stats;
};

export default getSystemStats;
