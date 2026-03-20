import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import {
  PaginationQuerySchema,
  CandidateFilterSchema,
  CreateProductCandidateSchema,
  UpdateProductCandidateSchema,
} from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import {
  createCandidate,
  updateCandidate,
} from "../../lib/services/candidate-service.js";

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

  // POST /api/candidates
  fastify.post<{ Body: unknown }>("/", async (request, reply) => {
    const parsed = CreateProductCandidateSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply
        .status(400)
        .send(err("Invalid request body", parsed.error.issues));
    }
    const candidate = await createCandidate(fastify.db, parsed.data);
    return reply.status(201).send(ok(candidate));
  });

  // PATCH /api/candidates/:id
  fastify.patch<{ Params: { id: string }; Body: unknown }>(
    "/:id",
    async (request, reply) => {
      const parsed = UpdateProductCandidateSchema.safeParse(request.body);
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
      const candidate = await updateCandidate(
        fastify.db,
        request.params.id,
        parsed.data
      );
      if (!candidate) {
        return reply.status(404).send(err("Candidate not found"));
      }
      return reply.send(ok(candidate));
    }
  );
};

export default candidatesRoute;
