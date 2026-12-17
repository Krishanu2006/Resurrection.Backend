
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

// --------------------------------------------------
// GET OR CREATE USER PROFILE
// --------------------------------------------------

export const getOrCreateUserProfile = async (user, accessToken) => {
  const userSupabase = createUserClient(accessToken);

  // 1. Check whether the profile already exists.
  const { data: existingProfile, error: profileError } =
    await userSupabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  // 2. If profile exists, check completion status.
  if (existingProfile) {
    const profileCompletionRequired =
      !existingProfile.full_name?.trim() ||
      !existingProfile.college_name?.trim() ||
      !existingProfile.phone?.trim();

    return {
      profile: existingProfile,
      profileCompletionRequired
    };
  }

  // 3. Retrieve available information from Auth metadata.
  const fullName =
    user.user_metadata?.full_name ||
    user.user_metadata?.name;

  const collegeName = user.user_metadata?.college_name;
  const phone = user.user_metadata?.phone;

  // 4. Check whether all mandatory fields are available.
  if (
    !fullName?.trim() ||
    !collegeName?.trim() ||
    !phone?.trim()
  ) {
    return {
      profile: null,
      profileCompletionRequired: true
    };
  }

  // 5. Create the participant profile.
  const { data: newProfile, error: insertError } =
    await userSupabase
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName.trim(),
        college_name: collegeName.trim(),
        phone: phone.trim()
      })
      .select()
      .single();

  if (insertError) {
    throw insertError;
  }

  return {
    profile: newProfile,
    profileCompletionRequired: false
  };
};

export const updateUserProfile = async (
  user,
  accessToken,
  { fullName, collegeName, phone }
) => {
  const userSupabase = createUserClient(accessToken);
  const { data, error } = await userSupabase
    .from("profiles")
    .upsert(
      {
        id: user.id,
        full_name: fullName.trim(),
        college_name: collegeName.trim(),
        phone: phone.trim()
      },
      { onConflict: "id" }
    )
    .select()
    .single();

  if (error) {
    throw error;
  }

  return data;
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

  const user = data.user;

  // 3. Retrieve or create the participant profile.
  const profileResult = await getOrCreateUserProfile(
    user,
    accessToken
  );

  // 4. Return authentication details.
  return {
    user,
    profile: profileResult.profile,
    profileCompletionRequired:
      profileResult.profileCompletionRequired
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

  const profileResult = await getOrCreateUserProfile(
    user,
    session.access_token
  );

  return {
    user,
    session,
    profile: profileResult.profile,
    profileCompletionRequired:
      profileResult.profileCompletionRequired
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
