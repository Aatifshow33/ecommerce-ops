import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import {
  PaginationQuerySchema,
  CreateCreativeAssetSchema,
  UpdateCreativeAssetSchema,
} from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import { createCreativeAsset, updateCreativeAsset } from "../../lib/services/creative-service.js";
import { z } from "zod";

const CreativeFilterSchema = z.object({
  productId: z.string().uuid().optional(),
  status: z.string().optional(),
  format: z.string().optional(),
});

const creativesRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/creatives
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(CreativeFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, productId, status, format } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.CreativeAssetWhereInput = {
      ...(productId !== undefined && { productId }),
      ...(status !== undefined && {
        status: status as Prisma.CreativeAssetWhereInput["status"],
      }),
      ...(format !== undefined && {
        format: format as Prisma.CreativeAssetWhereInput["format"],
      }),
    };

    const [items, total] = await Promise.all([
      fastify.db.creativeAsset.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        include: { product: { select: { id: true, sku: true, title: true } } },
      }),
      fastify.db.creativeAsset.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/creatives/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const creative = await fastify.db.creativeAsset.findUnique({
      where: { id: request.params.id },
      include: { product: { select: { id: true, sku: true, title: true } } },
    });

    if (!creative) {
      return reply.status(404).send(err("Creative asset not found"));
    }

    return reply.send(ok(creative));
  });

  // POST /api/creatives
  fastify.post<{ Body: unknown }>("/", async (request, reply) => {
    const parsed = CreateCreativeAssetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }

    const product = await fastify.db.product.findUnique({
      where: { id: parsed.data.productId },
    });
    if (!product) {
      return reply.status(422).send(err("Product not found for given productId"));
    }

    const creative = await createCreativeAsset(fastify.db, parsed.data);
    return reply.status(201).send(ok(creative));
  });

  // PATCH /api/creatives/:id
  fastify.patch<{ Params: { id: string }; Body: unknown }>("/:id", async (request, reply) => {
    const parsed = UpdateCreativeAssetSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }
    if (Object.keys(parsed.data).length === 0) {
      return reply.status(400).send(err("Request body must include at least one field to update"));
    }

    const creative = await updateCreativeAsset(fastify.db, request.params.id, parsed.data);
    if (!creative) return reply.status(404).send(err("Creative asset not found"));

    return reply.send(ok(creative));
  });
};

export default creativesRoute;
