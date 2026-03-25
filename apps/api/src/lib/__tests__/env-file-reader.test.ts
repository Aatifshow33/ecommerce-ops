/**
 * Contract tests: readEnvFileVar startup helper — Phase 40.
 *
 * Proves the .env mismatch detection helper correctly parses variable
 * values from a .env file content, covering the exact format used in
 * this repo's root .env.
 *
 * Uses a real temp file — zero network/DB setup required.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readEnvFileVar } from "../../server.js";

// Write a temp .env file for each test
function withTempEnv(content: string, fn: (filePath: string) => void): void {
  const filePath = path.join(os.tmpdir(), `test-env-${Date.now()}.env`);
  fs.writeFileSync(filePath, content, "utf8");
  try {
    fn(filePath);
  } finally {
    fs.unlinkSync(filePath);
  }
}

// 1. Reads a present variable correctly
withTempEnv("SHOPIFY_STORE_DOMAIN=skybridgecx.myshopify.com\nSHOPIFY_ACCESS_TOKEN=shpat_abc\n", (f) => {
  assert.strictEqual(
    readEnvFileVar(f, "SHOPIFY_STORE_DOMAIN"),
    "skybridgecx.myshopify.com",
    "must return value for a present key"
  );
});

// 2. Returns undefined for a missing variable
withTempEnv("DATABASE_URL=postgres://localhost/db\n", (f) => {
  assert.strictEqual(
    readEnvFileVar(f, "SHOPIFY_STORE_DOMAIN"),
    undefined,
    "must return undefined when key is not present"
  );
});

// 3. Returns undefined when file does not exist
{
  const result = readEnvFileVar("/nonexistent/path/.env", "SHOPIFY_STORE_DOMAIN");
  assert.strictEqual(result, undefined, "must return undefined when file cannot be read");
}

// 4. Handles commented-out variable (prefixed with #)
withTempEnv("# SHOPIFY_STORE_DOMAIN=commented.myshopify.com\nSHOPIFY_STORE_DOMAIN=real.myshopify.com\n", (f) => {
  assert.strictEqual(
    readEnvFileVar(f, "SHOPIFY_STORE_DOMAIN"),
    "real.myshopify.com",
    "must return the uncommented value, not the commented-out one"
  );
});

// 5. Handles value with spaces around = sign
withTempEnv("SHOPIFY_STORE_DOMAIN = trimmed.myshopify.com\n", (f) => {
  assert.strictEqual(
    readEnvFileVar(f, "SHOPIFY_STORE_DOMAIN"),
    "trimmed.myshopify.com",
    "must trim whitespace around the = separator"
  );
});

console.log("✓ env-file-reader: 5/5 assertions passed");
