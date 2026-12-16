
import { supabase } from "../config/supabase.js";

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
