import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, OrderFilterSchema, UpdateOrderSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import { updateOrder } from "../../lib/services/order-service.js";

const ordersRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/orders
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(OrderFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, customerId, fulfillmentStatus, financialStatus, riskStatus, from, to } =
      parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.OrderWhereInput = {
      ...(customerId !== undefined && { customerId }),
      ...(fulfillmentStatus !== undefined && {
        fulfillmentStatus: fulfillmentStatus as Prisma.OrderWhereInput["fulfillmentStatus"],
      }),
      ...(financialStatus !== undefined && {
        financialStatus: financialStatus as Prisma.OrderWhereInput["financialStatus"],
      }),
      ...(riskStatus !== undefined && {
        riskStatus: riskStatus as Prisma.OrderWhereInput["riskStatus"],
      }),
      ...((from !== undefined || to !== undefined) && {
        placedAt: {
          ...(from !== undefined && { gte: from }),
          ...(to !== undefined && { lte: to }),
        },
      }),
    };

    const [items, total] = await Promise.all([
      fastify.db.order.findMany({
        where,
        orderBy: { placedAt: "desc" },
        skip,
        take: limit,
        include: {
          customer: { select: { id: true, email: true } },
          items: { select: { id: true, quantity: true, salePrice: true, lineMargin: true } },
        },
      }),
      fastify.db.order.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/orders/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const order = await fastify.db.order.findUnique({
      where: { id: request.params.id },
      include: {
        customer: true,
        items: {
          include: {
            product: { select: { id: true, sku: true, title: true } },
            variant: { select: { id: true, sku: true, option1: true } },
          },
        },
        tickets: { select: { id: true, issueType: true, sentiment: true, resolvedAt: true } },
      },
    });

    if (!order) {
      return reply.status(404).send(err("Order not found"));
    }

    return reply.send(ok(order));
  });

  // PATCH /api/orders/:id — operator mutations (fulfillmentStatus, riskStatus only)
  fastify.patch<{ Params: { id: string }; Body: unknown }>("/:id", async (request, reply) => {
    const parsed = UpdateOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }
    if (Object.keys(parsed.data).length === 0) {
      return reply.status(400).send(err("Request body must include at least one field to update"));
    }
    const order = await updateOrder(fastify.db, request.params.id, parsed.data);
    if (!order) return reply.status(404).send(err("Order not found"));
    return reply.send(ok(order));
  });
};

export default ordersRoute;
