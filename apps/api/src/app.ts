/**
 * Fastify app factory.
 * Registers all plugins in dependency order, then all routes.
 * Does NOT start listening — that is server.ts's job.
 */

import Fastify, { type FastifyInstance, type FastifyServerOptions } from "fastify";
import envPlugin from "./plugins/env.js";
import prismaPlugin from "./plugins/prisma.js";
import corsPlugin from "./plugins/cors.js";
import errorHandlerPlugin from "./plugins/error-handler.js";
import requestLoggerPlugin from "./plugins/request-logger.js";
import { registerRoutes } from "./routes/index.js";

function loggerOptions(): FastifyServerOptions["logger"] {
  if (process.env["NODE_ENV"] !== "production") {
    return {
      level: process.env["LOG_LEVEL"] ?? "info",
      transport: { target: "pino-pretty", options: { colorize: true } },
    };
  }
  return { level: process.env["LOG_LEVEL"] ?? "info" };
}

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({ logger: loggerOptions() });

  // ── 1. Config / env (must be first — other plugins may depend on fastify.config)
  await app.register(envPlugin);

  // ── 2. Infrastructure plugins
  await app.register(errorHandlerPlugin);
  await app.register(requestLoggerPlugin);
  await app.register(corsPlugin);

  // ── 3. Data layer
  await app.register(prismaPlugin);

  // ── 4. Routes
  await registerRoutes(app);

  return app;
}
