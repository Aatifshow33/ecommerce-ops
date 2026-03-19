import { buildApp } from "./app.js";

const start = async () => {
  const app = await buildApp();

  const port = parseInt(process.env["PORT"] ?? "3001", 10);
  const host = process.env["HOST"] ?? "0.0.0.0";

  try {
    await app.listen({ port, host });
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
};

start();
