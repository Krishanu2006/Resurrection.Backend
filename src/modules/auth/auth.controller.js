import {
  registerSchema,
  loginSchema,
  refreshTokenSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  resendVerificationSchema,
  oauthUrlSchema,
  oauthSessionSchema
} from "./auth.validation.js";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  clearAuthCookies,
  getAuthCookie,
  setAuthCookies
} from "./auth.cookies.js";
import {
  registerUser,
  loginUser,
  refreshUserSession,
  logoutUser,
  requestPasswordReset,
  updateUserPassword,
  resendVerificationEmail,
  authenticateOAuthUser,
  createOAuthUrl,
  updateUserPasswordWithSession
} from "./auth.service.js";

const getEmailDeliveryFailure = (error) => {
  const code = String(error?.code || "").toLowerCase();
  const message = String(error?.message || "").toLowerCase();

  if (
    code === "email_address_not_authorized" ||
    message.includes("email address not authorized")
  ) {
    return {
      status: 503,
      message:
        "Supabase's default email service only sends to project team addresses. Configure custom SMTP in Supabase Auth settings to email other users."
    };
  }

  if (
    code === "over_email_send_rate_limit" ||
    code === "over_request_rate_limit" ||
    message.includes("rate limit")
  ) {
    return {
      status: 429,
      message:
        "Supabase's email rate limit was reached. Wait before retrying or configure custom SMTP."
    };
  }

  if (
    code.includes("smtp") ||
    message.includes("smtp") ||
    message.includes("sending confirmation email") ||
    message.includes("sending recovery email")
  ) {
    return {
      status: 502,
      message:
        "Supabase could not deliver the email. Check Supabase Auth email logs and SMTP settings."
    };
  }

  return null;
};

export const register = async (req, res) => {
  try {
    const validation = registerSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const result = await registerUser(validation.data);
    if (result.session) {
      setAuthCookies(res, result.session);
    }

    return res.status(201).json({
      success: true,
      message: result.session
        ? "Account created and signed in."
        : "If you already have an account, use Forgot password or sign in with Google/GitHub.",
      data: {
        user: result.session && result.user
          ? {
              id: result.user.id,
              email: result.user.email
            }
          : null
      }
    });

  } catch (error) {
    console.error("Registration error:", {
      message: error.message,
      code: error.code,
      status: error.status,
      name: error.name,
      details: error.details,
      hint: error.hint
    });

    if (error.code === "user_already_exists") {
      return res.status(400).json({
        success: false,
        message:
          "Registration could not be completed. If you already have an account, use Forgot password or sign in with Google/GitHub."
      });
    }

    const emailFailure = getEmailDeliveryFailure(error);
    if (emailFailure) {
      return res.status(emailFailure.status).json({
        success: false,
        message: emailFailure.message
      });
    }

    return res.status(400).json({
      success: false,
      message: "Registration failed. Check backend logs."
    });
  }
};


export const login = async (req, res) => {
  try {
    // 1. Validate login credentials
    const validation = loginSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    // 2. Authenticate participant
    const result = await loginUser(validation.data);
    setAuthCookies(res, result.session);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      data: {
        user: {
          id: result.user.id,
          email: result.user.email
        }
      }
    });

  } catch (error) {
    console.error("Login error:", {
      message: error.message,
      code: error.code,
      status: error.status,
      name: error.name,
      details: error.details,
      hint: error.hint
    });

    if (error.code === "email_not_confirmed") {
      return res.status(403).json({
        success: false,
        message: "Please verify your email before logging in."
      });
    }

    if (
      error.code === "invalid_credentials" ||
      error.code === "invalid_grant"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to log in. Please try again."
    });
  }
};


export const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Authenticated successfully",
    data: {
      user: {
        id: req.user.id,
        email: req.user.email
      }
    }
  });
};


export const refreshSession = async (req, res) => {
  try {
    const validation = refreshTokenSchema.safeParse(req.body ?? {});

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const refreshToken = validation.data.refreshToken ||
      getAuthCookie(req, REFRESH_TOKEN_COOKIE);
    if (!refreshToken) {
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: "Session refresh failed. Please log in again."
      });
    }

    const result = await refreshUserSession(refreshToken);
    setAuthCookies(res, result.session);

    return res.status(200).json({
      success: true,
      message: "Session refreshed successfully",
      data: {
        user: {
          id: result.user.id,
          email: result.user.email
        }
      }
    });

  } catch (error) {
    console.error("Session refresh error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    clearAuthCookies(res);
    return res.status(401).json({
      success: false,
      message: "Session refresh failed. Please log in again."
    });
  }
};


export const logout = async (req, res) => {
  const authorization = req.headers.authorization;
  const accessToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : getAuthCookie(req, ACCESS_TOKEN_COOKIE);

  try {
    if (accessToken) await logoutUser(accessToken);

    clearAuthCookies(res);
    return res.status(200).json({
      success: true,
      message: "Logout successful."
    });

  } catch (error) {
    console.error("Logout error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    clearAuthCookies(res);
    return res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again."
    });
  }
};



export const forgotPassword = async (req, res) => {
  try {
    const validation = forgotPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    await requestPasswordReset(validation.data.email);

    return res.status(200).json({
      success: true,
      message:
        "If an account exists with this email, a password-reset link will be sent."
    });

  } catch (error) {
    console.error("Forgot password error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    const emailFailure = getEmailDeliveryFailure(error);
    if (emailFailure) {
      return res.status(emailFailure.status).json({
        success: false,
        message: emailFailure.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to process your request. Please try again."
    });
  }
};




export const resetPassword = async (req, res) => {
  try {
    const validation = resetPasswordSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    const user = validation.data.tokenHash
      ? await updateUserPassword(
          validation.data.tokenHash,
          validation.data.newPassword
        )
      : await updateUserPasswordWithSession(validation.data);

    return res.status(200).json({
      success: true,
      message: "Password reset successful.",
      data: {
        userId: user.id
      }
    });

  } catch (error) {
    console.error("Password reset error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    return res.status(400).json({
      success: false,
      message: "Invalid or expired recovery link, or password update failed."
    });
  }
};



export const resendVerification = async (req, res) => {
  try {
    const validation = resendVerificationSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message
        }))
      });
    }

    await resendVerificationEmail(validation.data.email);

    return res.status(200).json({
      success: true,
      message:
        "If the account requires verification, a confirmation email will be sent."
    });

  } catch (error) {
    console.error("Resend verification error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    const emailFailure = getEmailDeliveryFailure(error);
    if (emailFailure) {
      return res.status(emailFailure.status).json({
        success: false,
        message: emailFailure.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to process the request. Please try again."
    });
  }
};

export const oauthUrl = async (req, res) => {
  const validation = oauthUrlSchema.safeParse(req.body);

  if (!validation.success) {
    return res.status(400).json({
      success: false,
      message: "Choose a supported sign-in provider."
    });
  }

  try {
    const url = await createOAuthUrl(validation.data.provider);

    return res.status(200).json({
      success: true,
      data: { url }
    });
  } catch (error) {
    console.error("OAuth URL error:", {
      message: error.message,
      code: error.code,
      status: error.status
    });

    return res.status(502).json({
      success: false,
      message: "Unable to start social sign-in. Check the provider settings in Supabase."
    });
  }
};

export const oauthSession = async (req, res, next) => {
  try {
    const validation = oauthSessionSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "A complete sign-in session is required."
      });
    }

    const result = await authenticateOAuthUser(validation.data);
    setAuthCookies(res, result.session);

    return res.status(200).json({
      success: true,
      message: "OAuth authentication successful.",
      data: { user: result.user }
    });
  } catch (error) {
    next(error);
  }
};
