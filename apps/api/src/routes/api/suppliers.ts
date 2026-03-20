import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import { PaginationQuerySchema, SupplierFilterSchema } from "@ecommerce-ops/shared";
import { CreateSupplierSchema, UpdateSupplierSchema } from "@ecommerce-ops/shared";
import { createSupplier, updateSupplier } from "../../lib/services/supplier-service.js";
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

  // POST /api/suppliers
  fastify.post<{ Body: unknown }>("/", async (request, reply) => {
    const parsed = CreateSupplierSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }
    const supplier = await createSupplier(fastify.db, parsed.data);
    return reply.status(201).send(ok(supplier));
  });

  // PATCH /api/suppliers/:id
  fastify.patch<{ Params: { id: string }; Body: unknown }>("/:id", async (request, reply) => {
    const parsed = UpdateSupplierSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid request body", parsed.error.issues));
    }
    if (Object.keys(parsed.data).length === 0) {
      return reply.status(400).send(err("Request body must include at least one field to update"));
    }
    const supplier = await updateSupplier(fastify.db, request.params.id, parsed.data);
    if (!supplier) return reply.status(404).send(err("Supplier not found"));
    return reply.send(ok(supplier));
  });
};

export default suppliersRoute;
