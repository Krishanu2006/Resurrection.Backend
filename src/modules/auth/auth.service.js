
import { supabase, supabaseAdmin } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { createClient } from "@supabase/supabase-js";

// --------------------------------------------------
// USER REGISTRATION
// --------------------------------------------------

export const registerUser = async ({
  fullName,
  email,
  password,
  collegeName
}) => {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        college_name: collegeName
      },
      emailRedirectTo: `${env.frontendUrl}/auth/callback`
    }
  });

  if (error) {
    throw error;
  }

  return {
    user: data.user,
    session: data.session
  };
};

// --------------------------------------------------
// USER-SCOPED SUPABASE CLIENT
// --------------------------------------------------

const createUserClient = (accessToken) => {
  return createClient(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      global: {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      },
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    }
  );
};

export const authenticateOAuthUser = async (accessToken) => {
  // 1. Create a user-scoped Supabase client.
  const userSupabase = createUserClient(accessToken);

  // 2. Verify the access token and retrieve the authenticated user.
  const { data, error } = await userSupabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error("Invalid or expired authentication session.");
  }

  return {
    user: data.user
  };
};

export const createOAuthUrl = async (provider) => {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${env.frontendUrl}/auth/callback`,
      skipBrowserRedirect: true
    }
  });

  if (error) {
    throw error;
  }

  if (!data.url) {
    throw new Error("Unable to create the OAuth sign-in URL.");
  }

  return data.url;
};

// --------------------------------------------------
// USER LOGIN
// --------------------------------------------------

export const loginUser = async ({ email, password }) => {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    throw error;
  }

  const { user, session } = data;

  return {
    user,
    session
  };
};

// --------------------------------------------------
// REFRESH USER SESSION
// --------------------------------------------------

export const refreshUserSession = async (refreshToken) => {
  const { data, error } = await supabase.auth.refreshSession({
    refresh_token: refreshToken
  });

  if (error) {
    throw error;
  }

  if (!data.session || !data.user) {
    throw new Error("Unable to refresh session.");
  }

  return {
    user: data.user,
    session: data.session
  };
};

// --------------------------------------------------
// USER LOGOUT
// --------------------------------------------------

export const logoutUser = async (accessToken) => {
  const { error } = await supabaseAdmin.auth.admin.signOut(
    accessToken,
    "local"
  );

  if (error) {
    throw error;
  }

  return true;
};

// --------------------------------------------------
// PASSWORD RESET REQUEST
// --------------------------------------------------

export const requestPasswordReset = async (email) => {
  const { data, error } = await supabase.auth.resetPasswordForEmail(
    email,
    {
      redirectTo: `${env.frontendUrl}/auth/reset-password`
    }
  );

  if (error) {
    throw error;
  }

  return data;
};

// --------------------------------------------------
// UPDATE USER PASSWORD
// --------------------------------------------------

export const updateUserPassword = async (tokenHash, newPassword) => {
  const recoveryClient = createClient(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    }
  );

  // Verify password-recovery token.
  const { data: verificationData, error: verificationError } =
    await recoveryClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery"
    });

  if (verificationError || !verificationData.session) {
    throw verificationError || new Error("Invalid recovery session.");
  }

  // Update password.
  const { data, error } = await recoveryClient.auth.updateUser({
    password: newPassword
  });

  if (error) {
    throw error;
  }

  return data.user;
};

export const updateUserPasswordWithSession = async ({
  accessToken,
  refreshToken,
  newPassword
}) => {
  const recoveryClient = createClient(
    env.supabaseUrl,
    env.supabasePublishableKey,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
      }
    }
  );

  const { data: sessionData, error: sessionError } =
    await recoveryClient.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });

  if (sessionError || !sessionData?.user) {
    throw sessionError || new Error("Invalid recovery session.");
  }

  const { data, error } = await recoveryClient.auth.updateUser({
    password: newPassword
  });

  if (error) {
    throw error;
  }

  return data.user;
};

// --------------------------------------------------
// RESEND VERIFICATION EMAIL
// --------------------------------------------------

export const resendVerificationEmail = async (email) => {
  const { data, error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: {
      emailRedirectTo: `${env.frontendUrl}/auth/callback`
    }
  });

  if (error) {
    throw error;
  }

  return data;
};
