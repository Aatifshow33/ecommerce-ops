import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import {
  PaginationQuerySchema,
  ProductFilterSchema,
  CreateProductSchema,
  UpdateProductSchema,
} from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import {
  createProduct,
  updateProduct,
} from "../../lib/services/product-service.js";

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

  // POST /api/products
  fastify.post<{ Body: unknown }>("/", async (request, reply) => {
    const parsed = CreateProductSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .status(400)
        .send(err("Invalid request body", parsed.error.issues));
    }
    const product = await createProduct(fastify.db, parsed.data);
    return reply.status(201).send(ok(product));
  });

  // PATCH /api/products/:id
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    "/:id",
    async (request, reply) => {
      const parsed = UpdateProductSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply
          .status(400)
          .send(err("Invalid request body", parsed.error.issues));
      }
      if (Object.keys(parsed.data).length === 0) {
        return reply
          .status(400)
          .send(err("Request body must include at least one field to update"));
      }
      const product = await updateProduct(
        fastify.db,
        request.params.id,
        parsed.data
      );
      if (!product) {
        return reply.status(404).send(err("Product not found"));
      }
      return reply.send(ok(product));
    }
  );
};

export default productsRoute;
