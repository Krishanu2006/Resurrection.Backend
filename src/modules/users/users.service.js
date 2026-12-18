import { supabaseAdmin } from "../../config/supabase.js";

export const createAppUser = async (authUser, { name, phone, college }) => {
  const utype = authUser.email_confirmed_at ? "validated" : "unvalidated";

  const { data, error } = await supabaseAdmin
    .from("users")
    .insert({
      auth_id: authUser.id,
      name,
      phone,
      mail: authUser.email,
      college,
      utype
    })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const getUserWithTeams = async (user) => {
  const { data: memberships, error } = await supabaseAdmin
    .from("teammembers")
    .select("team_id, event, role, registeredteams(id, name, event, status, members, leader_id)")
    .eq("user_id", user.id);

  if (error) throw error;
  return { ...user, teams: memberships || [] };
};

export const updateAppUser = async (userId, updates) => {
  const { data, error } = await supabaseAdmin
    .from("users")
    .update(updates)
    .eq("id", userId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteAppUser = async (userId) => {
  const { error } = await supabaseAdmin.rpc("rpc_delete_user", {
    p_user_id: userId
  });

  if (error) throw error;
};
