import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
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

  // POST /api/creatives — Phase 4
  fastify.post("/", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });

  // PATCH /api/creatives/:id — Phase 4
  fastify.patch<{ Params: { id: string } }>("/:id", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default creativesRoute;
