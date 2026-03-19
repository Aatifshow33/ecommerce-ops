import { PrismaClient } from "@prisma/client";
import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

declare module "fastify" {
  interface FastifyInstance {
    db: PrismaClient;
  }
}

const prismaPlugin: FastifyPluginAsync = async (fastify) => {
  const db = new PrismaClient({
    log: [
      { level: "warn", emit: "event" },
      { level: "error", emit: "event" },
    ],
  });

  db.$on("warn", (e) => fastify.log.warn({ source: "prisma" }, e.message));
  db.$on("error", (e) => fastify.log.error({ source: "prisma" }, e.message));

  await db.$connect();
  fastify.log.info("Prisma connected");

  fastify.decorate("db", db);

  fastify.addHook("onClose", async () => {
    await db.$disconnect();
    fastify.log.info("Prisma disconnected");
  });
};

export default fp(prismaPlugin, { name: "prisma", dependencies: ["env"] });
