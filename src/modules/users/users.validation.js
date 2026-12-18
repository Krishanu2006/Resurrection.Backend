import { z } from "zod";

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  phone: z.string().trim().regex(/^[0-9]{10}$/, "Phone must be exactly 10 digits"),
  college: z.string().trim().min(2, "College name must be at least 2 characters")
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").optional(),
    college: z.string().trim().min(2, "College name must be at least 2 characters").optional()
  })
  .strict()
  .refine((data) => data.name !== undefined || data.college !== undefined, {
    message: "Provide at least name or college to update (phone and mail cannot be changed)"
  });
