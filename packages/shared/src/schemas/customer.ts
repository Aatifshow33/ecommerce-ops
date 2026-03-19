import { z } from "zod";

export const CustomerSchema = z.object({
  id: z.string().uuid(),
  shopifyCustomerId: z.string().nullable(),
  email: z.string().email(),
  phone: z.string().nullable(),
  firstOrderAt: z.coerce.date().nullable(),
  sourceChannel: z.string().nullable(),
  totalOrders: z.number().int().nonnegative(),
  ltv: z.number().nonnegative(),
  emailConsent: z.boolean(),
  smsConsent: z.boolean(),
  klaviyoProfileId: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});

export const CreateCustomerSchema = CustomerSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  totalOrders: z.number().int().nonnegative().optional(),
  ltv: z.number().nonnegative().optional(),
  emailConsent: z.boolean().optional(),
  smsConsent: z.boolean().optional(),
});

export type Customer = z.infer<typeof CustomerSchema>;
export type CreateCustomer = z.infer<typeof CreateCustomerSchema>;
