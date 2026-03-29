import { z } from 'zod';

export const contactSubmissionKindSchema = z.enum(['support', 'feedback']);

export const contactSubmissionBodySchema = z.object({
  kind: contactSubmissionKindSchema,
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(5000),
  /** Empty string when omitted (e.g. signed-in user). */
  email: z.union([z.string().email(), z.literal('')]).optional(),
});

export type ContactSubmissionInput = z.infer<typeof contactSubmissionBodySchema>;
