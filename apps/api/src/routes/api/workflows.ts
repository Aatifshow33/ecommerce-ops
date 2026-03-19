import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, WorkflowRunFilterSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";

const workflowsRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/workflows/runs
  fastify.get("/runs", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(WorkflowRunFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, workflowName, status, from, to } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.WorkflowRunWhereInput = {
      ...(workflowName !== undefined && { workflowName }),
      ...(status !== undefined && {
        status: status as Prisma.WorkflowRunWhereInput["status"],
      }),
      ...((from !== undefined || to !== undefined) && {
        createdAt: {
          ...(from !== undefined && { gte: from }),
          ...(to !== undefined && { lte: to }),
        },
      }),
    };

    const [items, total] = await Promise.all([
      fastify.db.workflowRun.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      fastify.db.workflowRun.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/workflows/runs/:id
  fastify.get<{ Params: { id: string } }>("/runs/:id", async (request, reply) => {
    const run = await fastify.db.workflowRun.findUnique({
      where: { id: request.params.id },
    });

    if (!run) {
      return reply.status(404).send(err("Workflow run not found"));
    }

    return reply.send(ok(run));
  });
};

export default workflowsRoute;
