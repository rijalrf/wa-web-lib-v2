import env from "./config/env.js";
import createApp from "./http/server.js";
import logger from "./logger.js";
import waService from "./services/whatsapp.js";
const app = createApp();
app.listen(env.port, "0.0.0.0", () => {
    logger.info(`REST listening on :${env.port}`);
    waService.start().catch((error) => logger.error({ error }, "Failed to start WA"));
});
for (const sig of ["SIGTERM", "SIGINT"]) {
    process.on(sig, async () => {
        try {
            await waService.shutdown();
        }
        catch (error) {
            logger.error({ error }, "Failed to shutdown gracefully");
        }
        process.exit(0);
    });
}
