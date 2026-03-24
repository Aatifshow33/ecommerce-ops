import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, AuditLogFilterSchema } from "@ecommerce-ops/shared";
import { paginated, err } from "../../lib/response.js";

const auditLogsRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/audit-logs
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(AuditLogFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, entityType, entityId, action } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.AuditLogWhereInput = {
      ...(entityType !== undefined && { entityType }),
      ...(entityId !== undefined && { entityId }),
      ...(action !== undefined && {
        action: action as Prisma.AuditLogWhereInput["action"],
      }),
    };

    const [items, total] = await Promise.all([
      fastify.db.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          entityType: true,
          entityId: true,
          action: true,
          actorType: true,
          actorRef: true,
          beforeJson: true,
          afterJson: true,
          createdAt: true,
        },
      }),
      fastify.db.auditLog.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });
};

export default auditLogsRoute;
