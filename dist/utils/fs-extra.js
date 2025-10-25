import { mkdir, rename, rm } from "fs/promises";
export const ensureDir = async (dir) => {
    try {
        await mkdir(dir, { recursive: true });
    }
    catch {
        // ignore if cannot ensure, caller will fail later
    }
};
export const forceRemoveDir = async (dir, attempts = 5) => {
    const bak = `${dir}.bak-${Date.now()}`;
    try {
        await rename(dir, bak);
    }
    catch {
        // directory might not exist or rename failed, continue to removal attempt
    }
    for (let i = 0; i < attempts; i++) {
        try {
            await rm(bak, { recursive: true, force: true });
            return;
        }
        catch {
            await new Promise((resolve) => setTimeout(resolve, 300 + i * 200));
        }
    }
    await rm(dir, { recursive: true, force: true });
};
export default { ensureDir, forceRemoveDir };
