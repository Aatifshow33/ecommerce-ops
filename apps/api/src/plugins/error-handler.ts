import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";
import { err } from "../lib/response.js";

const errorHandlerPlugin: FastifyPluginAsync = async (fastify) => {
  fastify.setErrorHandler((error, request, reply) => {
    // ── Zod validation errors ──────────────────────────────────────────────────
    if (error instanceof ZodError) {
      return reply.status(400).send(
        err("Validation error", error.issues)
      );
    }

    // ── Prisma known request errors ────────────────────────────────────────────
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return reply.status(404).send(err("Resource not found"));
      }
      if (error.code === "P2002") {
        return reply.status(409).send(err("Conflict — resource already exists"));
      }
      if (error.code === "P2003") {
        return reply.status(422).send(
          err("Referenced record not found", { field: (error.meta as Record<string,unknown> | undefined)?.["field_name"] ?? null })
        );
      }
      fastify.log.warn({ prismaCode: error.code }, "Prisma known error");
      return reply.status(400).send(err("Database request error"));
    }

    // ── Prisma connection/init errors ──────────────────────────────────────────
    if (error instanceof Prisma.PrismaClientInitializationError) {
      fastify.log.error(error, "Prisma initialization error");
      return reply.status(503).send(err("Database unavailable"));
    }

    // ── Fastify HTTP errors (statusCode set by Fastify itself) ─────────────────
    const status = (error as { statusCode?: number }).statusCode ?? 500;
    if (status < 500) {
      return reply.status(status).send(err(error.message));
    }

    // ── Unhandled server errors ────────────────────────────────────────────────
    fastify.log.error({ err: error, url: request.url }, "Unhandled error");
    return reply.status(500).send(err("Internal server error"));
  });
};

export default fp(errorHandlerPlugin, { name: "error-handler" });
