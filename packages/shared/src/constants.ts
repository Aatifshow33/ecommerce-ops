export const APP_NAME = "ecommerce-opsv1";
export const API_VERSION = "v1";

/** Nav items used by the admin dashboard sidebar. */
export const NAV_ITEMS = [
  "candidates",
  "suppliers",
  "products",
  "orders",
  "margins",
  "creatives",
  "support",
  "alerts",
  "workflow-runs",
] as const;

export type NavItem = (typeof NAV_ITEMS)[number];
