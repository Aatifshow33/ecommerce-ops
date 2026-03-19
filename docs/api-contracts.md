# API Contracts

> **Phase 2** — contracts and request/response shapes.
> Endpoints are not yet implemented (Phase 3+). This doc is the source of truth for what they will accept and return.

## Conventions

| Convention | Detail |
|-----------|--------|
| Base URL | `http://localhost:3001` |
| API version prefix | `/api/v1` |
| Auth header | `Authorization: Bearer <jwt>` (Phase 3+) |
| Content-Type | `application/json` |
| ID format | UUID v4 |
| Timestamps | ISO-8601 UTC |
| Monetary values | Decimal string in JSON (e.g. `"34.99"`) |

### Response envelope

```ts
// Success
{ "success": true, "data": <T> }

// Error
{ "success": false, "error": "human-readable message", "details": <optional> }
```

### Pagination

All list endpoints accept:

| Query param | Type | Default | Max |
|-------------|------|---------|-----|
| `page` | integer | 1 | — |
| `limit` | integer | 20 | 100 |

List responses return:

```json
{
  "success": true,
  "data": {
    "items": [...],
    "total": 42,
    "page": 1,
    "limit": 20,
    "hasNextPage": true
  }
}
```

---

## Candidates `/api/v1/candidates`

### `GET /api/v1/candidates`

List product candidates.

**Query params**

| Param | Type | Description |
|-------|------|-------------|
| `status` | `discovered \| scoring \| approved \| rejected \| archived` | Filter by status |
| `productFamily` | string | Filter by product family |
| `minScore` | number | Filter by minimum overall score |
| `page` | integer | — |
| `limit` | integer | — |

**Response** `200`

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": "uuid",
        "source": "TikTok Shop",
        "sourceUrl": "https://...",
        "normalizedName": "Posture Corrector V2",
        "productFamily": "Health & Wellness",
        "overallScore": 8.4,
        "status": "approved",
        "discoveredAt": "2026-01-10T00:00:00Z",
        "createdAt": "2026-01-10T00:00:00Z",
        "updatedAt": "2026-01-15T11:00:00Z"
      }
    ],
    "total": 3,
    "page": 1,
    "limit": 20,
    "hasNextPage": false
  }
}
```

### `GET /api/v1/candidates/:id`

**Response** `200` — full candidate object (all fields).

### `POST /api/v1/candidates`

**Body** — `CreateProductCandidateSchema` (see `packages/shared/src/schemas/candidate.ts`)

Required: `source`, `normalizedName`, `productFamily`

### `PATCH /api/v1/candidates/:id`

**Body** — `UpdateProductCandidateSchema` (all fields optional)

### `DELETE /api/v1/candidates/:id`

Soft-delete (sets `status = archived`). No hard deletes in Phase 2+.

---

## Suppliers `/api/v1/suppliers`

### `GET /api/v1/suppliers`

**Query params**

| Param | Type |
|-------|------|
| `productFamily` | string |
| `country` | string (ISO 3166-1 alpha-2) |
| `verificationStatus` | `unverified \| verified \| rejected` |

### `GET /api/v1/suppliers/:id`

Full supplier object.

### `POST /api/v1/suppliers`

**Body** — `CreateSupplierSchema`

Required: `productFamily`, `supplierName`, `country`

### `PATCH /api/v1/suppliers/:id`

**Body** — `UpdateSupplierSchema`

---

## Products `/api/v1/products`

### `GET /api/v1/products`

**Query params**

| Param | Type |
|-------|------|
| `status` | `draft \| active \| archived \| discontinued` |
| `category` | string |
| `supplierId` | UUID |

Response includes nested `variants` array.

### `GET /api/v1/products/:id`

Full product with `variants` and `creativeAssets`.

### `POST /api/v1/products`

**Body** — `CreateProductSchema`

Required: `sku`, `title`

### `PATCH /api/v1/products/:id`

**Body** — `UpdateProductSchema`

### `GET /api/v1/products/:id/variants`

List variants for a product.

### `POST /api/v1/products/:id/variants`

**Body** — `CreateProductVariantSchema`

Required: `sku`, `price`

---

## Creatives `/api/v1/creatives`

### `GET /api/v1/creatives`

**Query params**

| Param | Type |
|-------|------|
| `productId` | UUID |
| `status` | `draft \| review \| approved \| live \| paused \| archived` |
| `format` | `video \| image \| carousel \| ugc` |

### `POST /api/v1/creatives`

**Body** — `CreateCreativeAssetSchema`

Required: `productId`, `format`

### `PATCH /api/v1/creatives/:id`

Update creative metadata or performance metrics.

---

## Orders `/api/v1/orders`

### `GET /api/v1/orders`

**Query params**

| Param | Type |
|-------|------|
| `customerId` | UUID |
| `fulfillmentStatus` | enum |
| `financialStatus` | enum |
| `riskStatus` | `low \| medium \| high \| flagged` |
| `from` | ISO date |
| `to` | ISO date |

### `GET /api/v1/orders/:id`

Full order with `items` array.

### `PATCH /api/v1/orders/:id/fulfillment`

**Body**

```json
{ "fulfillmentStatus": "fulfilled" }
```

### `GET /api/v1/orders/:id/margin`

Returns computed margin breakdown for the order.

**Response** `200`

```json
{
  "success": true,
  "data": {
    "orderId": "uuid",
    "subtotal": "34.99",
    "landedCostTotal": "7.60",
    "fulfillmentCostTotal": "3.20",
    "adCostAllocated": "12.40",
    "netMargin": "14.85",
    "netMarginPct": 0.39
  }
}
```

---

## Customers `/api/v1/customers`

### `GET /api/v1/customers`

**Query params**: `sourceChannel`, `emailConsent`, `page`, `limit`

### `GET /api/v1/customers/:id`

Full customer with `totalOrders` and `ltv`.

### `GET /api/v1/customers/:id/orders`

Paginated order history for the customer.

---

## Tickets `/api/v1/tickets`

### `GET /api/v1/tickets`

**Query params**

| Param | Type |
|-------|------|
| `customerId` | UUID |
| `issueType` | enum |
| `resolvedOnly` | boolean |

### `GET /api/v1/tickets/:id`

Full ticket object.

### `POST /api/v1/tickets`

**Body** — `CreateTicketSchema`

Required: `customerId`, `source`, `issueType`

### `PATCH /api/v1/tickets/:id/resolve`

**Body**

```json
{
  "finalResolution": "Refund issued.",
  "refundAmount": 34.99
}
```

Sets `resolvedAt = now()`.

---

## Workflow Runs `/api/v1/workflow-runs`

### `GET /api/v1/workflow-runs`

**Query params**

| Param | Type |
|-------|------|
| `workflowName` | string |
| `status` | `running \| completed \| failed \| cancelled` |
| `from` | ISO date |
| `to` | ISO date |

### `GET /api/v1/workflow-runs/:id`

Full run object.

### `POST /api/v1/workflow-runs/trigger`

Manually trigger a named workflow.

**Body**

```json
{ "workflowName": "candidate-scoring-pipeline", "triggerRef": "manual" }
```

---

## Approvals `/api/v1/approvals`

### `GET /api/v1/approvals`

**Query params**: `entityType`, `entityId`, `status`, `approvalStage`

### `GET /api/v1/approvals/:id`

### `POST /api/v1/approvals/:id/decide`

**Body** — `ApprovalDecisionSchema`

```json
{
  "status": "approved",
  "decisionNotes": "Sample quality passed."
}
```

Sets `decidedAt = now()` and `decidedBy` from the auth context.

---

## Events `/api/v1/events`

Read-only. Events are ingested by webhooks (Phase 3+).

### `GET /api/v1/events`

**Query params**: `entityType`, `entityId`, `sourceSystem`, `eventName`, `processingStatus`

### `GET /api/v1/events/:id`

---

## Alerts `/api/v1/alerts`

Placeholder — Phase 4.

---

## Health

### `GET /health`

No auth required.

```json
{
  "status": "ok",
  "timestamp": "2026-03-19T17:42:11.349Z",
  "uptime": 3.27,
  "env": "development"
}
```
