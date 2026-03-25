import type { FastifyPluginAsync } from "fastify";
import type { Prisma } from "@prisma/client";
import {
  PaginationQuerySchema,
  ProductFilterSchema,
  CreateProductSchema,
  UpdateProductSchema,
  ReconcileResponseDataSchema,
  summarizeReconcileContractIssues,
  PublishResponseDataSchema,
  ResyncResponseDataSchema,
  LastPublishRunSchema,
} from "@ecommerce-ops/shared";
import { paginated, ok, err } from "../../lib/response.js";
import {
  createProduct,
  updateProduct,
} from "../../lib/services/product-service.js";
import {
  publishProduct,
  resyncProduct,
  PublishGateError,
  ShopifyApiError,
  ShopifyCredentialsMissingError,
} from "../../lib/services/publish-service.js";
import { reconcileProduct, ReconcileGateError, isShopifyDrifted } from "../../lib/services/reconcile-service.js";
import { requireShopifyConfig } from "../../lib/services/shopify-client.js";
import { classifyShopifyVariantIntegrity } from "../../lib/utils/shopify-variant-integrity.js";

/** Products with grossMarginTarget below this threshold are flagged as low-margin. */
const LOW_MARGIN_THRESHOLD = 0.3;

const productsRoute: FastifyPluginAsync = async (fastify) => {
  // GET /api/products
  fastify.get("/", async (request, reply) => {
    const parsed = PaginationQuerySchema.merge(ProductFilterSchema).safeParse(
      request.query
    );
    if (!parsed.success) {
      return reply.status(400).send(err("Invalid query parameters", parsed.error.issues));
    }

    const { page, limit, status, category, supplierId, lowMarginOnly } = parsed.data;
    const skip = (page - 1) * limit;

    const where: Prisma.ProductWhereInput = {
      ...(status !== undefined && {
        status: status as Prisma.ProductWhereInput["status"],
      }),
      ...(category !== undefined && { category }),
      ...(supplierId !== undefined && { supplierId }),
      // lowMarginOnly: match products with null grossMarginTarget or below threshold
      ...(lowMarginOnly && {
        OR: [
          { grossMarginTarget: null },
          { grossMarginTarget: { lt: LOW_MARGIN_THRESHOLD } },
        ],
      }),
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
          variants: { select: { id: true, sku: true, option1: true, price: true, shopifyVariantId: true } },
        },
      }),
      fastify.db.product.count({ where }),
    ]);

    // Attach the most-recent product-publish WorkflowRun to each product.
    // Single batch query — not N+1.
    const productIds = items.map((p) => p.id);
    // Include product-resync runs so a successful resync also clears shopifyDrifted.
    const publishRuns = productIds.length > 0
      ? await fastify.db.workflowRun.findMany({
          where: {
            workflowName: { in: ["product-publish", "product-resync"] },
            triggerRef: { in: productIds },
          },
          orderBy: { createdAt: "desc" },
          select: { triggerRef: true, status: true, completedAt: true, errorMessage: true, createdAt: true },
        })
      : [];

    // Keep the most recent run (any status) and the most recent *completed* run per product.
    // Results are already ordered desc by createdAt so the first match per product is the latest.
    const lastPublishRunByProduct: Record<string, typeof publishRuns[number]> = {};
    const lastSuccessAtByProduct: Record<string, Date> = {};

    for (const run of publishRuns) {
      if (!run.triggerRef) continue;
      if (!lastPublishRunByProduct[run.triggerRef]) {
        lastPublishRunByProduct[run.triggerRef] = run;
      }
      if (
        run.status === "completed" &&
        run.completedAt &&
        !lastSuccessAtByProduct[run.triggerRef]
      ) {
        lastSuccessAtByProduct[run.triggerRef] = run.completedAt;
      }
    }

    const enrichedItems = items.map((p) => {
      const lastPublishRunRaw = lastPublishRunByProduct[p.id] ?? null;
      let lastPublishRun: typeof lastPublishRunRaw = null;
      if (lastPublishRunRaw !== null) {
        // Convert Prisma Date fields to ISO strings for wire-format schema validation.
        // JSON.stringify does the same conversion when sending the response, so the
        // client always receives strings regardless of which branch is taken here.
        const wireForValidation = {
          status: lastPublishRunRaw.status,
          completedAt: lastPublishRunRaw.completedAt?.toISOString() ?? null,
          errorMessage: lastPublishRunRaw.errorMessage,
          createdAt: lastPublishRunRaw.createdAt.toISOString(),
        };
        const validated = LastPublishRunSchema.safeParse(wireForValidation);
        if (validated.success) {
          lastPublishRun = lastPublishRunRaw;
        } else {
          fastify.log.warn(
            { issues: validated.error.issues, productId: p.id },
            "lastPublishRun failed contract validation — omitting from response"
          );
          // lastPublishRun stays null
        }
      }
      const lastSuccessAt = lastSuccessAtByProduct[p.id] ?? null;

      const shopifyDrifted = isShopifyDrifted(
        p.shopifyProductId,
        p.updatedAt,
        lastSuccessAt
      );

      const shopifyVariantIntegrity = classifyShopifyVariantIntegrity(
        p.shopifyProductId,
        p.variants,
        p.sku
      );

      return {
        ...p,
        lastPublishRun,
        lastSuccessfulPublishAt: lastSuccessAt ? lastSuccessAt.toISOString() : null,
        shopifyDrifted,
        shopifyVariantIntegrity,
      };
    });

    return reply.send(paginated(enrichedItems, total, page, limit));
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

  // POST /api/products/:id/publish
  // Approval-gated Shopify publish.
  // Gate: product must be status=active with a non-null targetPrice.
  // On success: persists shopifyProductId, writes audit log, creates workflow run.
  // On failure: product record is left unchanged.
  fastify.post<{ Params: { id: string } }>(
    "/:id/publish",
    async (request, reply) => {
      // Validate credentials before any DB work
      let shopifyConfig;
      try {
        shopifyConfig = requireShopifyConfig(
          fastify.config.SHOPIFY_STORE_DOMAIN,
          fastify.config.SHOPIFY_ACCESS_TOKEN
        );
      } catch (e) {
        if (e instanceof ShopifyCredentialsMissingError) {
          return reply.status(503).send(
            err("Shopify credentials are not configured", {
              hint: "Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN environment variables.",
            })
          );
        }
        throw e;
      }

      try {
        const result = await publishProduct(
          fastify.db,
          request.params.id,
          shopifyConfig
        );

        const publishPayload = {
          product: result.product,
          shopifyProductId: result.shopifyProductId,
          shopifyVariantId: result.shopifyVariantId,
          created: result.created,
        };
        const publishValidated = PublishResponseDataSchema.safeParse(publishPayload);
        if (!publishValidated.success) {
          fastify.log.error(
            { issues: publishValidated.error.issues, productId: request.params.id },
            "Publish result failed contract validation"
          );
          return reply.status(500).send(
            err("Internal contract error — publish result shape mismatch")
          );
        }
        return reply.status(200).send(ok(publishPayload));
      } catch (e) {
        if ((e as { notFound?: boolean }).notFound) {
          return reply.status(404).send(err("Product not found"));
        }
        if (e instanceof PublishGateError) {
          return reply.status(422).send(err(e.reason));
        }
        if (e instanceof ShopifyApiError) {
          fastify.log.error(
            { shopifyStatus: e.status, shopifyErrors: e.shopifyErrors, productId: request.params.id },
            "Shopify API error during publish"
          );
          return reply.status(502).send(
            err("Shopify API error — publish failed", {
              shopifyStatus: e.status,
            })
          );
        }
        throw e; // bubble to global error handler
      }
    }
  );

  // POST /api/products/:id/resync
  // Resync an already-published product to Shopify using current local data.
  // Gate: product must already have shopifyProductId, be status=active, have a price.
  // On success: updates shopifyVariantId if it changed; audit + workflow recorded.
  // On failure: product record is left unchanged; shopifyProductId is preserved.
  fastify.post<{ Params: { id: string } }>(
    "/:id/resync",
    async (request, reply) => {
      // Validate credentials before any DB work
      let shopifyConfig;
      try {
        shopifyConfig = requireShopifyConfig(
          fastify.config.SHOPIFY_STORE_DOMAIN,
          fastify.config.SHOPIFY_ACCESS_TOKEN
        );
      } catch (e) {
        if (e instanceof ShopifyCredentialsMissingError) {
          return reply.status(503).send(
            err("Shopify credentials are not configured", {
              hint: "Set SHOPIFY_STORE_DOMAIN and SHOPIFY_ACCESS_TOKEN environment variables.",
            })
          );
        }
        throw e;
      }

      try {
        const result = await resyncProduct(
          fastify.db,
          request.params.id,
          shopifyConfig
        );

        const resyncPayload = {
          product: result.product,
          shopifyProductId: result.shopifyProductId,
          shopifyVariantId: result.shopifyVariantId,
        };
        const resyncValidated = ResyncResponseDataSchema.safeParse(resyncPayload);
        if (!resyncValidated.success) {
          fastify.log.error(
            { issues: resyncValidated.error.issues, productId: request.params.id },
            "Resync result failed contract validation"
          );
          return reply.status(500).send(
            err("Internal contract error — resync result shape mismatch")
          );
        }
        return reply.status(200).send(ok(resyncPayload));
      } catch (e) {
        if ((e as { notFound?: boolean }).notFound) {
          return reply.status(404).send(err("Product not found"));
        }
        if (e instanceof PublishGateError) {
          return reply.status(422).send(err(e.reason));
        }
        if (e instanceof ShopifyApiError) {
          fastify.log.error(
            { shopifyStatus: e.status, shopifyErrors: e.shopifyErrors, productId: request.params.id },
            "Shopify API error during resync"
          );
          return reply.status(502).send(
            err("Shopify API error — resync failed", {
              shopifyStatus: e.status,
            })
          );
        }
        throw e;
      }
    }
  );

  // GET /api/products/:id/reconcile
  // Pull current Shopify state and compare with local product data.
  // Read-only — no writes, no audit log, no WorkflowRun.
  // Gate: product must already be Shopify-linked.
  // Returns ReconcileResult with status (in_sync | mismatch) and any field diffs.
  fastify.get<{ Params: { id: string } }>(
    "/:id/reconcile",
    async (request, reply) => {
      let shopifyConfig;
      try {
        shopifyConfig = requireShopifyConfig(
          fastify.config.SHOPIFY_STORE_DOMAIN,
          fastify.config.SHOPIFY_ACCESS_TOKEN
        );
      } catch (e) {
        if (e instanceof ShopifyCredentialsMissingError) {
          return reply.status(503).send(
            err("Shopify credentials are not configured")
          );
        }
        throw e;
      }

      try {
        const result = await reconcileProduct(
          fastify.db,
          request.params.id,
          shopifyConfig
        );
        const validated = ReconcileResponseDataSchema.safeParse(result);
        if (!validated.success) {
          fastify.log.error(
            {
              reconcileContractError: summarizeReconcileContractIssues(validated.error),
              productId: request.params.id,
            },
            "Reconcile result failed contract validation"
          );
          return reply.status(500).send(
            err("Internal contract error — reconcile result shape mismatch")
          );
        }
        return reply.send(ok(validated.data));
      } catch (e) {
        if ((e as { notFound?: boolean }).notFound) {
          return reply.status(404).send(err("Product not found"));
        }
        if (e instanceof ReconcileGateError) {
          return reply.status(422).send(err(e.reason));
        }
        if (e instanceof ShopifyApiError) {
          fastify.log.error(
            { shopifyStatus: e.status, productId: request.params.id },
            "Shopify API error during reconcile"
          );
          return reply.status(502).send(
            err("Shopify API error — reconcile check failed", {
              shopifyStatus: e.status,
            })
          );
        }
        throw e;
      }
    }
  );
};

export default productsRoute;
