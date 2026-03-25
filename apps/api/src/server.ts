/**
 * Server bootstrap.
 * Builds the app, starts listening, and handles graceful shutdown.
 */

import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { buildApp } from "./app.js";

// ── Shopify config visibility ──────────────────────────────────────────────────

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// apps/api/src → apps/api → apps → monorepo root
const MONOREPO_ROOT = path.resolve(__dirname, "../../..");
const ENV_FILE = path.join(MONOREPO_ROOT, ".env");

/**
 * Read a single variable value from a .env file without importing dotenv.
 * Used only for mismatch detection at startup — never for runtime config.
 */
export function readEnvFileVar(filePath: string, key: string): string | undefined {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const match = raw.match(new RegExp(`^${key}\\s*=\\s*(.+)$`, "m"));
    return match?.[1]?.trim();
  } catch {
    return undefined;
  }
}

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

  // Log the effective Shopify store domain and warn if the shell env is
  // overriding the .env file value (silent stale-config problem, Phase 40).
  const effectiveDomain = app.config.SHOPIFY_STORE_DOMAIN;
  if (!effectiveDomain) {
    app.log.warn("SHOPIFY_STORE_DOMAIN is not set — Shopify publish/resync/reconcile calls will fail");
  } else {
    app.log.info({ shopifyStoreDomain: effectiveDomain }, "Shopify store active");
    const dotEnvDomain = readEnvFileVar(ENV_FILE, "SHOPIFY_STORE_DOMAIN");
    if (dotEnvDomain && dotEnvDomain !== effectiveDomain) {
      app.log.warn(
        { effective: effectiveDomain, dotEnv: dotEnvDomain },
        "SHOPIFY_STORE_DOMAIN mismatch: shell env is overriding .env — unset the shell variable or restart in a clean shell to use .env"
      );
    }
  }

  try {
    await app.listen({ port, host });
    app.log.info(`API listening on http://${host}:${port}`);
  } catch (err) {
    app.log.error(err, "Failed to start server");
    process.exit(1);
  }
}
