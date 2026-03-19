import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, CandidateFilterSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";

const candidatesRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/candidates
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(CandidateFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, status, productFamily, minScore } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductCandidateWhereInput = {
      ...(status !== undefined && {
        status: status as Prisma.ProductCandidateWhereInput["status"],
      }),
      ...(productFamily !== undefined && { productFamily }),
      ...(minScore !== undefined && { overallScore: { gte: minScore } }),
    };

    const [items, total] = await Promise.all([
      fastify.db.productCandidate.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      fastify.db.productCandidate.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/candidates/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const candidate = await fastify.db.productCandidate.findUnique({
      where: { id: request.params.id },
      include: { products: { select: { id: true, sku: true, title: true, status: true } } },
    });

    if (!candidate) {
      return reply.status(404).send(err("Candidate not found"));
    }

    return reply.send(ok(candidate));
  });

  // POST /api/candidates — Phase 4
  fastify.post("/", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });

  // PATCH /api/candidates/:id — Phase 4
  fastify.patch<{ Params: { id: string } }>("/:id", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default candidatesRoute;
