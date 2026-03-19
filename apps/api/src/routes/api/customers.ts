import type { FastifyPluginAsync } from "fastify";
import { PaginationQuerySchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import { z } from "zod";

const CustomerFilterSchema = z.object({
  email: z.string().optional(),
  sourceChannel: z.string().optional(),
  emailConsent: z.coerce.boolean().optional(),
});

const customersRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/customers
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(CustomerFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, email, sourceChannel, emailConsent } = parsed.data;
    const skip = (page - 1) * limit;

    const where = {
      ...(email !== undefined && { email: { contains: email, mode: "insensitive" as const } }),
      ...(sourceChannel !== undefined && { sourceChannel }),
      ...(emailConsent !== undefined && { emailConsent }),
    };

    const [items, total] = await Promise.all([
      fastify.db.customer.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      fastify.db.customer.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/customers/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const customer = await fastify.db.customer.findUnique({
      where: { id: request.params.id },
      include: {
        orders: { select: { id: true, orderNumber: true, total: true, placedAt: true }, take: 10, orderBy: { placedAt: "desc" } },
        tickets: { select: { id: true, issueType: true, resolvedAt: true }, take: 10 },
      },
    });

    if (!customer) {
      return reply.status(404).send(err("Customer not found"));
    }

    return reply.send(ok(customer));
  });
};

export default customersRoute;
