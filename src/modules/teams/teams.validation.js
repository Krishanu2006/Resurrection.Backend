import { z } from "zod";

export const createTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters"),
  event: z.enum(["dd", "hk"], { message: "Event must be 'dd' or 'hk'" })
});

export const updateTeamSchema = z.object({
  name: z.string().trim().min(2, "Team name must be at least 2 characters")
});

export const addMemberSchema = z.object({
  userId: z.coerce.number().int().positive("Valid userId is required")
});

export const listOpenTeamsQuerySchema = z.object({
  event: z.enum(["dd", "hk"]).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0)
});

export const searchTeamsQuerySchema = z.object({
  q: z.string().trim().min(1).optional(),
  event: z.enum(["dd", "hk"]).optional(),
  status: z.enum(["open", "registered"]).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0)
});
