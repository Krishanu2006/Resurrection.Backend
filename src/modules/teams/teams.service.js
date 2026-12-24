import { supabaseAdmin } from "../../config/supabase.js";

export const minimumMembersForEvent = (event) => {
  if (event === "hk") return 1;
  if (event === "mp") return 1;
  return event === "dd" ? 2 : 3;
};

export const listOpenTeams = async ({ event, limit, offset }) => {
  let query = supabaseAdmin
    .from("registeredteams")
    .select("id, name, leader_id, event, status, members", { count: "exact" })
    .eq("status", "open")
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  if (event) {
    query = query.eq("event", event);
  }

  const { data, error, count } = await query;
  if (error) throw error;
  return { teams: data || [], total: count ?? 0 };
};

export const searchTeams = async ({ q, event, status, limit, offset }) => {
  let query = supabaseAdmin
    .from("registeredteams")
    .select("id, name, leader_id, event, status, members", { count: "exact" })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  if (q) query = query.ilike("name", `%${q}%`);
  if (event) query = query.eq("event", event);
  if (status) query = query.eq("status", status);

  const { data, error, count } = await query;
  if (error) throw error;
  return { teams: data || [], total: count ?? 0 };
};

export const getMyTeams = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from("teammembers")
    .select("role, registeredteams(id, registration_id, name, leader_id, event, status, members, invite_code, teammembers(role, participant_event_id, users(id, name, college)))")
    .eq("user_id", userId);

  if (error) throw error;
  return (data || []).map((row) => {
    const team = row.registeredteams;
    return {
      ...team,
      myRole: row.role,
      memberList: (team.teammembers || []).map((member) => ({
        role: member.role,
        participant_event_id: member.participant_event_id,
        ...member.users
      }))
    };
  });
};

export const getTeamById = async (teamId) => {
  const { data: team, error: teamError } = await supabaseAdmin
    .from("registeredteams")
    .select("id, registration_id, name, leader_id, event, status, members")
    .eq("id", teamId)
    .maybeSingle();

  if (teamError) throw teamError;
  if (!team) {
    const err = new Error("Team not found");
    err.code = "P0002";
    throw err;
  }

  const { data: members, error: membersError } = await supabaseAdmin
    .from("teammembers")
    .select("role, participant_event_id, users(id, name, college)")
    .eq("team_id", teamId);

  if (membersError) throw membersError;

  return {
    ...team,
    memberList: (members || []).map((m) => ({
      role: m.role,
      participant_event_id: m.participant_event_id,
      ...m.users
    }))
  };
};

export const createTeamTx = async (userId, { name, event }) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_create_team", {
    p_user_id: userId,
    p_name: name,
    p_event: event
  });

  if (error) throw error;
  return data;
};

export const registerMaydayTx = async (userId) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_register_mayday", {
    p_user_id: userId
  });

  if (error) throw error;
  return data;
};

export const joinTeamByCodeTx = async (userId, inviteCode) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_join_team_by_code", {
    p_user_id: userId,
    p_invite_code: inviteCode
  });

  if (error) throw error;
  return data;
};

export const updateTeamDetails = async (teamId, leaderId, { name }) => {
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("registeredteams")
    .select("*")
    .eq("id", teamId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!existing) {
    const err = new Error("Team not found");
    err.code = "P0002";
    throw err;
  }
  if (existing.leader_id !== leaderId) {
    const err = new Error("Only the team leader can update team details");
    err.code = "42501";
    throw err;
  }
  if (existing.status !== "open") {
    const err = new Error("Cannot update a team that is already registered");
    err.code = "22023";
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("registeredteams")
    .update({ name })
    .eq("id", teamId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const registerTeamFinal = async (teamId, leaderId) => {
  const { data: existing, error: fetchError } = await supabaseAdmin
    .from("registeredteams")
    .select("*")
    .eq("id", teamId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (!existing) {
    const err = new Error("Team not found");
    err.code = "P0002";
    throw err;
  }
  if (existing.leader_id !== leaderId) {
    const err = new Error("Only the team leader can finalize registration");
    err.code = "42501";
    throw err;
  }
  if (existing.status === "registered") {
    const err = new Error("Team is already registered");
    err.code = "22023";
    throw err;
  }

  const minimumMembers = minimumMembersForEvent(existing.event);
  if (existing.members < minimumMembers) {
    const eventName = existing.event === "hk" ? "Hack Box" : existing.event === "mp" ? "Mayday Protocol" : "Deep Space Debug";
    const memberLabel = existing.event === "mp" ? "participant" : "team members";
    const err = new Error(`${eventName} requires at least ${minimumMembers} ${memberLabel} to register.`);
    err.code = "22023";
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("registeredteams")
    .update({ status: "registered" })
    .eq("id", teamId)
    .eq("status", "open")
    .select()
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    const err = new Error("Team is already registered");
    err.code = "22023";
    throw err;
  }
  return data;
};

export const getTeamRegistrationRecipients = async (teamId) => {
  const { data, error } = await supabaseAdmin
    .from("teammembers")
    .select("user_id, users(name, mail)")
    .eq("team_id", teamId);

  if (error) throw error;
  return (data || [])
    .filter((member) => member.users?.mail)
    .map((member) => ({
      userId: member.user_id,
      name: member.users.name,
      email: member.users.mail
    }));
};

export const addMemberTx = async (teamId, leaderId, targetUserId) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_add_team_member", {
    p_team_id: teamId,
    p_leader_user_id: leaderId,
    p_target_user_id: targetUserId
  });

  if (error) throw error;
  return data;
};

export const removeMemberTx = async (teamId, actorUserId, targetUserId) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_remove_team_member", {
    p_team_id: teamId,
    p_actor_user_id: actorUserId,
    p_target_user_id: targetUserId
  });

  if (error) throw error;
  return data;
};

export const deleteTeamTx = async (teamId, leaderId) => {
  const { error } = await supabaseAdmin.rpc("rpc_delete_team", {
    p_team_id: teamId,
    p_leader_user_id: leaderId
  });

  if (error) throw error;
};
