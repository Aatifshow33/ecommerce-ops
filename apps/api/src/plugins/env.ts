import path from "node:path";
import { fileURLToPath } from "node:url";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import Env from "@fastify/env";

// Resolve monorepo root so dotenv finds .env regardless of cwd
// __dirname = apps/api/src/plugins → up 4 levels = monorepo root
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = path.resolve(__dirname, "../../../..");

const schema = {
  type: "object",
  required: ["DATABASE_URL", "JWT_SECRET"],
  properties: {
    NODE_ENV: {
      type: "string",
      default: "development",
    },
    PORT: {
      type: "integer",
      default: 3001,
    },
    HOST: {
      type: "string",
      default: "0.0.0.0",
    },
    LOG_LEVEL: {
      type: "string",
      default: "info",
    },
    DATABASE_URL: {
      type: "string",
    },
    JWT_SECRET: {
      type: "string",
    },
    SHOPIFY_WEBHOOK_SECRET: {
      type: "string",
    },
    SHOPIFY_STORE_DOMAIN: {
      type: "string",
    },
    SHOPIFY_ACCESS_TOKEN: {
      type: "string",
    },
  },
};

declare module "fastify" {
  interface FastifyInstance {
    config: {
      NODE_ENV: string;
      PORT: number;
      HOST: string;
      LOG_LEVEL: string;
      DATABASE_URL: string;
      JWT_SECRET: string;
      SHOPIFY_WEBHOOK_SECRET: string | undefined;
      SHOPIFY_STORE_DOMAIN: string | undefined;
      SHOPIFY_ACCESS_TOKEN: string | undefined;
    };
  }
}

const envPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(Env, {
    schema,
    dotenv: { path: path.join(MONOREPO_ROOT, ".env") },
  });
};

export default fp(envPlugin, { name: "env" });
