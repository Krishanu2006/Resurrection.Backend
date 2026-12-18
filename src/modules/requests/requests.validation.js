import { z } from "zod";

export const createRequestSchema = z.object({
  tid: z.coerce.number().int().positive("Valid team id (tid) is required")
});
