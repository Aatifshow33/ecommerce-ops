import pino, { type LoggerOptions } from "pino";

function buildOptions(): LoggerOptions {
  if (process.env["NODE_ENV"] !== "production") {
    return {
      level: process.env["LOG_LEVEL"] ?? "info",
      transport: { target: "pino-pretty", options: { colorize: true } },
    };
  }
  return { level: process.env["LOG_LEVEL"] ?? "info" };
}

export const logger = pino(buildOptions());
