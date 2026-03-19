import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, SupplierFilterSchema } from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";

const suppliersRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/suppliers
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(SupplierFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, productFamily, country, verificationStatus } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.SupplierWhereInput = {
      ...(productFamily !== undefined && { productFamily }),
      ...(country !== undefined && { country }),
      ...(verificationStatus !== undefined && {
        verificationStatus: verificationStatus as Prisma.SupplierWhereInput["verificationStatus"],
      }),
    };

    const [items, total] = await Promise.all([
      fastify.db.supplier.findMany({
        where,
        orderBy: { supplierName: "asc" },
        skip,
        take: limit,
      }),
      fastify.db.supplier.count({ where }),
    ]);

    return reply.send(paginated(items, total, page, limit));
  });

  // GET /api/suppliers/:id
  fastify.get<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const supplier = await fastify.db.supplier.findUnique({
      where: { id: request.params.id },
      include: { products: { select: { id: true, sku: true, title: true, status: true } } },
    });

    if (!supplier) {
      return reply.status(404).send(err("Supplier not found"));
    }

    return reply.send(ok(supplier));
  });

  // POST /api/suppliers — Phase 4
  fastify.post("/", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });

  // PATCH /api/suppliers/:id — Phase 4
  fastify.patch<{ Params: { id: string } }>("/:id", async (_request, reply) => {
    return reply.status(501).send(err("Not implemented — Phase 4"));
  });
};

export default suppliersRoute;
