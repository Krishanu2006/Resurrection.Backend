
import { supabase, supabaseAdmin } from "../config/supabase.js";

export const authenticateUser = async (req, res, next) => {
  try {
    // 1. Extract the Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please provide an access token."
      });
    }

    // 2. Extract the access token
    const accessToken = authHeader.split(" ")[1];

    if (!accessToken) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization header."
      });
    }

    // 3. Verify the token with Supabase Auth
    const { data, error } = await supabase.auth.getUser(accessToken);

    if (error || !data.user) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired access token. Please log in again."
      });
    }

    // 4. Attach authenticated user information to the request
    req.user = data.user;
    req.accessToken = accessToken;

    // 5. Continue to the protected route
    next();

  } catch (error) {
    console.error("Authentication middleware error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to verify authentication."
    });
  }
};

/**
 * Loads the application user row linked to req.user.id (auth_id).
 */
export const attachAppUser = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("auth_id", req.user.id)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data) {
      return res.status(403).json({
        success: false,
        message: "User profile not created. Please complete registration via POST /api/users."
      });
    }

    req.appUser = data;
    next();
  } catch (error) {
    console.error("attachAppUser error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Unable to load user profile."
    });
  }
};

/**
 * Ensures the application user is validated (or admin).
 */
export const requireValidatedUser = (req, res, next) => {
  if (!req.appUser || req.appUser.utype === "unvalidated") {
    return res.status(403).json({
      success: false,
      message: "Account must be validated to perform this action."
    });
  }
  next();
};
