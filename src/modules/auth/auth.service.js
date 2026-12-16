
import { supabase,supabaseAdmin } from "../../config/supabase.js";
import { env } from "../../config/env.js";
import { createClient } from "@supabase/supabase-js";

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

export const loginUser = async ({ email, password }) => {
  // 1. Authenticate participant
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    throw error;
  }

  const { user, session } = data;

  // 2. Create a user-scoped Supabase client
  // This ensures profile operations follow RLS.
  const userSupabase = createUserClient(session.access_token);

  // 3. Check whether the participant profile exists
  const { data: existingProfile, error: profileError } =
    await userSupabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError) {
    throw profileError;
  }

  if (existingProfile) {
    return {
      user,
      session,
      profile: existingProfile,
      profileCompletionRequired: false
    };
  }

  // 4. Retrieve registration information from Auth metadata
  const fullName = user.user_metadata?.full_name;
  const collegeName = user.user_metadata?.college_name;

  // OAuth users may need to complete their profile later.
  if (!fullName || !collegeName) {
    return {
      user,
      session,
      profile: null,
      profileCompletionRequired: true
    };
  }

  // 5. Create the missing participant profile
  const { data: newProfile, error: insertError } =
    await userSupabase
      .from("profiles")
      .insert({
        id: user.id,
        full_name: fullName,
        college_name: collegeName
      })
      .select()
      .single();

  if (insertError) {
    throw insertError;
  }

  return {
    user,
    session,
    profile: newProfile,
    profileCompletionRequired: false
  };
};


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

  // Verify that this is a valid password-recovery token.
  const { data: verificationData, error: verificationError } =
    await recoveryClient.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery"
    });

  if (verificationError || !verificationData.session) {
    throw verificationError || new Error("Invalid recovery session.");
  }

  // Update the password using the verified recovery session.
  const { data, error } = await recoveryClient.auth.updateUser({
    password: newPassword
  });

  if (error) throw error;

  return data.user;
};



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
