
import { z } from "zod";

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Full name must contain at least 2 characters")
    .max(100),

  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255)
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72),

  collegeName: z
    .string()
    .trim()
    .min(2, "College name is required")
    .max(150)
});


export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255)
    .transform((value) => value.toLowerCase()),

  password: z
    .string()
    .min(1, "Password is required")
    .max(72)
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required").optional()
});


export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255)
    .transform((value) => value.toLowerCase())
});


export const resetPasswordSchema = z.object({
  tokenHash: z.string().min(1, "Recovery token is required").optional(),
  accessToken: z.string().min(1).optional(),
  refreshToken: z.string().min(1).optional(),
  newPassword: z
    .string()
    .min(8, "Password must contain at least 8 characters")
    .max(72)
}).refine(
  (value) =>
    Boolean(value.tokenHash) ||
    Boolean(value.accessToken && value.refreshToken),
  {
    message: "A recovery token or recovery session is required"
  }
);


export const resendVerificationSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .max(255)
    .transform((value) => value.toLowerCase())
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  collegeName: z.string().trim().min(2).max(150),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9().\s-]{7,20}$/, "Enter a valid phone number")
});

export const oauthUrlSchema = z.object({
  provider: z.enum(["google", "github"])
});

export const oauthSessionSchema = z.object({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1)
});