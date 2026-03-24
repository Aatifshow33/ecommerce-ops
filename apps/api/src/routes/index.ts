/**
 * Route registration barrel.
 * Each route module is registered under its /api/<resource> prefix.
 * Health check lives at root (no /api prefix) for infra compatibility.
 */

import type { FastifyInstance } from "fastify";
import healthRoute from "./health.js";
import candidatesRoute from "./api/candidates.js";
import suppliersRoute from "./api/suppliers.js";
import productsRoute from "./api/products.js";
import creativesRoute from "./api/creatives.js";
import customersRoute from "./api/customers.js";
import ordersRoute from "./api/orders.js";
import ticketsRoute from "./api/tickets.js";
import workflowsRoute from "./api/workflows.js";
import auditLogsRoute from "./api/audit-logs.js";
import webhooksRoute from "./api/webhooks.js";

export async function registerRoutes(app: FastifyInstance): Promise<void> {
  // Infrastructure
  await app.register(healthRoute);

  // Domain routes
  await app.register(candidatesRoute, { prefix: "/api/candidates" });
  await app.register(suppliersRoute,  { prefix: "/api/suppliers"  });
  await app.register(productsRoute,   { prefix: "/api/products"   });
  await app.register(creativesRoute,  { prefix: "/api/creatives"  });
  await app.register(customersRoute,  { prefix: "/api/customers"  });
  await app.register(ordersRoute,     { prefix: "/api/orders"     });
  await app.register(ticketsRoute,    { prefix: "/api/tickets"    });
  await app.register(workflowsRoute,  { prefix: "/api/workflows"  });
  await app.register(auditLogsRoute, { prefix: "/api/audit-logs" });

  // Integrations
  await app.register(webhooksRoute, { prefix: "/api/webhooks" });
}
