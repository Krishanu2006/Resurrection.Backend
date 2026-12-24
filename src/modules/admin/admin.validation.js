import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(256)
});

export const adminTeamsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  q: z.string().trim().max(120).optional(),
  event: z.enum(["dd", "hk", "mp"]).optional(),
  status: z.enum(["open", "registered"]).optional()
});
