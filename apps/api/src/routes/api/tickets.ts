import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, TicketFilterSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";

const ticketsRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/tickets
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(TicketFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, customerId, issueType, resolvedOnly } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.TicketWhereInput = {
      ...(customerId !== undefined && { customerId }),
      ...(issueType !== undefined && {
        issueType: issueType as Prisma.TicketWhereInput["issueType"],
      }),
      ...(resolvedOnly === true && { resolvedAt: { not: null } }),
      ...(resolvedOnly === false && { resolvedAt: null }),
    };

    const [items, total] = await Promise.all([
      fastify.db.ticket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          customer: { select: { id: true, email: true } },
          order: { select: { id: true, orderNumber: true } },
        },
      }),
      fastify.db.ticket.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/tickets/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const ticket = await fastify.db.ticket.findUnique({
      where: { id: request.params.id },
      include: {
        customer: true,
        order: { select: { id: true, orderNumber: true, total: true } },
      },
    });

    if (!ticket) {
      return reply.status(404).send(err("Ticket not found"));
    }

    return reply.send(ok(ticket));
  });

  // PATCH /api/tickets/:id/resolve — Phase 4
  fastify.patch<{ Params: { id: string } }>("/:id/resolve", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default ticketsRoute;
