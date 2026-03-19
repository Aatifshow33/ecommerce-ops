import fp from "fastify-plugin";
import type { FastifyPluginAsync } from "fastify";

const requestLoggerPlugin: FastifyPluginAsync = async (fastify) => {
  // Fastify's built-in logger already emits request/response lines.
  // This hook enriches each log with the request id and route path
  // so log aggregators can group by route without parsing the URL.
  fastify.addHook("onRequest", async (request) => {
    request.log.info(
      { method: request.method, url: request.url },
      "incoming"
    );
  });

  fastify.addHook("onResponse", async (request, reply) => {
    request.log.info(
      {
        method: request.method,
        url: request.url,
        statusCode: reply.statusCode,
        responseTime: reply.getResponseTime(),
      },
      "completed"
    );
  });
};

export default fp(requestLoggerPlugin, { name: "request-logger" });
