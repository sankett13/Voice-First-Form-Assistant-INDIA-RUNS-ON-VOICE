import { createApp } from "./app";
import { loadConfig } from "./config/env";
import { buildContainer } from "./container";
import { logger } from "./lib/logger";

const config = loadConfig();
const container = buildContainer(config);
container.sessions.startSweeping();

const server = createApp(container).listen(config.PORT, () => {
  logger.info(`API listening on http://localhost:${config.PORT}`, { forms: container.forms.list().length });
});

const shutdown = () => {
  container.sessions.stopSweeping();
  server.close(() => process.exit(0));
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
