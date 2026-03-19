import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, ProductFilterSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";

const productsRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/products
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(ProductFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, status, category, supplierId } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      ...(status !== undefined && {
        status: status as Prisma.ProductWhereInput["status"],
      }),
      ...(category !== undefined && { category }),
      ...(supplierId !== undefined && { supplierId }),
    };

    const [items, total] = await Promise.all([
      fastify.db.product.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: {
          supplier: { select: { id: true, supplierName: true } },
          candidate: { select: { id: true, normalizedName: true, overallScore: true } },
          variants: { select: { id: true, sku: true, option1: true, price: true } },
        },
      }),
      fastify.db.product.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/products/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const product = await fastify.db.product.findUnique({
      where: { id: request.params.id },
      include: {
        supplier: true,
        candidate: true,
        variants: true,
        creativeAssets: { select: { id: true, format: true, angle: true, status: true, roas: true } },
      },
    });

    if (!product) {
      return reply.status(404).send(err("Product not found"));
    }

    return reply.send(ok(product));
  });

  // POST /api/products — Phase 4
  fastify.post("/", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });

  // PATCH /api/products/:id — Phase 4
  fastify.patch<{ Params: { id: string } }>("/:id", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default productsRoute;
