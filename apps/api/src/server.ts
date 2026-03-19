/**
 * Server bootstrap.
 * Builds the app, starts listening, and handles graceful shutdown.
 */

import { buildApp } from "./app.js";

export async function start(): Promise<void> {
  const app = await buildApp();

  // Port/host come from validated env (fastify.config) after buildApp resolves.
  // We also read process.env as a fallback in case buildApp is tested in isolation.
  const port = app.config.PORT;
  const host = app.config.HOST;

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, "Shutdown signal received");
    await app.close();
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT",  () => void shutdown("SIGINT"));

  try {
    await app.listen({ port, host });
    app.log.info(`API listening on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err, "Failed to start server");
    process.exit(1);
  }
}
