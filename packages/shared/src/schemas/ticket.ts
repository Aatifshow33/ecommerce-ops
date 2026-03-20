import { z } from "zod";
import { TicketSource, TicketIssueType, Sentiment } from "../enums.js";

export const TicketSchema = z.object({
  id: z.string().uuid(),
  customerId: z.string().uuid(),
  orderId: z.string().uuid().nullable(),
  source: z.enum(Object.values(TicketSource) as [string, ...string[]]),
  issueType: z.enum(Object.values(TicketIssueType) as [string, ...string[]]),
  sentiment: z.enum(Object.values(Sentiment) as [string, ...string[]]).nullable(),
  autoResolutionEligible: z.boolean(),
  draftResponse: z.string().nullable(),
  finalResolution: z.string().nullable(),
  refundAmount: z.number().nonnegative().nullable(),
  createdAt: z.coerce.date(),
  resolvedAt: z.coerce.date().nullable(),
});

export const CreateTicketSchema = TicketSchema.omit({
  id: true,
  createdAt: true,
  resolvedAt: true,
}).extend({
  autoResolutionEligible: z.boolean().optional(),
});

/** Operator-settable ticket fields only. */
export const UpdateTicketSchema = z.object({
  sentiment: z
    .enum(Object.values(Sentiment) as [string, ...string[]])
    .nullable()
    .optional(),
});

export type Ticket = z.infer<typeof TicketSchema>;
export type CreateTicket = z.infer<typeof CreateTicketSchema>;
export type UpdateTicket = z.infer<typeof UpdateTicketSchema>;
