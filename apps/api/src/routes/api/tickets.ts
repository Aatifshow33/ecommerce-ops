import type { FastifyPluginAsync } from "fastify";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { PaginationQuerySchema, TicketFilterSchema, UpdateTicketSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import { writeAudit } from "../../lib/utils/audit.js";
import { createRun, completeRun, failRun } from "../../lib/utils/workflow.js";

const ResolveTicketBodySchema = z.object({
  finalResolution: z.string().min(1).max(2000),
  refundAmount: z.coerce.number().min(0).optional(),
});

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

  // PATCH /api/tickets/:id — operator field updates (sentiment only)
  fastify.patch<{ Params: { id: string }; Body: unknown }>("/:id", async (request, reply) => {
    const parsed = UpdateTicketSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }
    if (Object.keys(parsed.data).length === 0) {
      return reply.status(400).send(err("Request body must include at least one field to update"));
    }

    const ticket = await fastify.db.ticket.findUnique({
      where: { id: request.params.id },
    });
    if (!ticket) {
      return reply.status(404).send(err("Ticket not found"));
    }

    const updated = await fastify.db.ticket.update({
      where: { id: request.params.id },
      data: {
        ...(parsed.data.sentiment !== undefined && {
          sentiment: parsed.data.sentiment as Prisma.TicketUpdateInput["sentiment"],
        }),
      },
      include: {
        customer: { select: { id: true, email: true } },
        order: { select: { id: true, orderNumber: true } },
      },
    });

    await writeAudit({
      db: fastify.db,
      entityType: "ticket",
      entityId: updated.id,
      action: "update",
      actorType: "system",
      actorRef: "api",
      before: { sentiment: ticket.sentiment },
      after: { sentiment: updated.sentiment },
    });

    return reply.send(ok(updated));
  });

  // PATCH /api/tickets/:id/resolve
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    "/:id/resolve",
    async (request, reply) => {
      // Validate request body
      const bodyParsed = ResolveTicketBodySchema.safeParse(request.body);
      if (!bodyParsed.success) {
        return reply
          .status(400)
          .send(err("Invalid request body", bodyParsed.error.issues));
      }
      const { finalResolution, refundAmount } = bodyParsed.data;

      // Fetch ticket
      const ticket = await fastify.db.ticket.findUnique({
        where: { id: request.params.id },
      });
      if (!ticket) {
        return reply.status(404).send(err("Ticket not found"));
      }
      if (ticket.resolvedAt !== null) {
        return reply.status(409).send(err("Ticket is already resolved"));
      }

      // Create workflow run before mutation
      const run = await createRun(
        fastify.db,
        "ticket-resolve",
        "manual",
        request.params.id
      );

      try {
        const resolved = await fastify.db.ticket.update({
          where: { id: request.params.id },
          data: {
            resolvedAt: new Date(),
            finalResolution,
            ...(refundAmount !== undefined && {
              refundAmount: new Prisma.Decimal(refundAmount),
            }),
          },
          include: {
            customer: { select: { id: true, email: true } },
            order: { select: { id: true, orderNumber: true } },
          },
        });

        await writeAudit({
          db: fastify.db,
          entityType: "ticket",
          entityId: resolved.id,
          action: "update",
          actorType: "system",
          actorRef: "ticket-resolve",
          before: {
            resolvedAt: null,
            finalResolution: ticket.finalResolution,
            refundAmount: ticket.refundAmount?.toString() ?? null,
          },
          after: {
            resolvedAt: resolved.resolvedAt?.toISOString() ?? null,
            finalResolution,
            refundAmount: refundAmount ?? null,
          },
        });

        await completeRun(fastify.db, run.id);
        return reply.send(ok(resolved));
      } catch (e) {
        await failRun(fastify.db, run.id, String(e));
        throw e;
      }
    }
  );
};

export default ticketsRoute;
