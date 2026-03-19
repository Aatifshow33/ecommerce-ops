import Fastify, { type FastifyServerOptions } from "fastify";
import cors from "@fastify/cors";
import envPlugin from "./env.js";
import healthRoute from "./routes/health.js";

function loggerOptions(): FastifyServerOptions["logger"] {
  if (process.env["NODE_ENV"] !== "production") {
    return {
      level: process.env["LOG_LEVEL"] ?? "info",
      transport: { target: "pino-pretty", options: { colorize: true } },
    };
  }
  return { level: process.env["LOG_LEVEL"] ?? "info" };
}

export async function buildApp() {
  const app = Fastify({ logger: loggerOptions() });

  // plugins
  await app.register(envPlugin);
  await app.register(cors, { origin: true });

  // routes
  await app.register(healthRoute);

  return app;
}
