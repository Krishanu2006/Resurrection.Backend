import { supabaseAdmin } from "../../config/supabase.js";

export const createTeamRequest = async (userId, tid) => {
  const { data: team, error: teamError } = await supabaseAdmin
    .from("registeredteams")
    .select("id, event, status, leader_id")
    .eq("id", tid)
    .maybeSingle();

  if (teamError) throw teamError;
  if (!team) {
    const err = new Error("Team not found");
    err.code = "P0002";
    throw err;
  }
  if (team.status !== "open") {
    const err = new Error("Cannot request to join a team that is not open");
    err.code = "22023";
    throw err;
  }
  if (team.leader_id === userId) {
    const err = new Error("Team leader cannot request to join their own team");
    err.code = "22023";
    throw err;
  }

  // Ensure user is not already in a team for this event
  const { data: existingMembership, error: memError } = await supabaseAdmin
    .from("teammembers")
    .select("team_id")
    .eq("user_id", userId)
    .eq("event", team.event)
    .maybeSingle();

  if (memError) throw memError;
  if (existingMembership) {
    const err = new Error(`You are already in a team for event '${team.event}'`);
    err.code = "23505";
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("teamrequest")
    .insert({ tid, req_from: userId, status: "pending" })
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const listMyRequests = async (userId) => {
  const { data, error } = await supabaseAdmin
    .from("teamrequest")
    .select("id, tid, status, registeredteams(id, name, event, status)")
    .eq("req_from", userId)
    .order("id", { ascending: false });

  if (error) throw error;
  return data || [];
};

export const listTeamRequests = async (teamId, leaderId) => {
  const { data: team, error: teamError } = await supabaseAdmin
    .from("registeredteams")
    .select("id, leader_id")
    .eq("id", teamId)
    .maybeSingle();

  if (teamError) throw teamError;
  if (!team) {
    const err = new Error("Team not found");
    err.code = "P0002";
    throw err;
  }
  if (team.leader_id !== leaderId) {
    const err = new Error("Only the team leader can view team requests");
    err.code = "42501";
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("teamrequest")
    .select("id, tid, req_from, status, users(id, name, mail, college)")
    .eq("tid", teamId)
    .order("id", { ascending: true });

  if (error) throw error;
  return data || [];
};

export const approveRequestTx = async (requestId, leaderId) => {
  const { data, error } = await supabaseAdmin.rpc("rpc_join_team_from_request", {
    p_request_id: requestId,
    p_leader_user_id: leaderId
  });

  if (error) throw error;
  return data;
};

export const rejectRequest = async (requestId, leaderId) => {
  const { data: reqRow, error: reqError } = await supabaseAdmin
    .from("teamrequest")
    .select("id, tid, status")
    .eq("id", requestId)
    .maybeSingle();

  if (reqError) throw reqError;
  if (!reqRow) {
    const err = new Error("Team request not found");
    err.code = "P0002";
    throw err;
  }
  if (reqRow.status !== "pending") {
    const err = new Error("Only pending requests can be rejected");
    err.code = "22023";
    throw err;
  }

  const { data: team, error: teamError } = await supabaseAdmin
    .from("registeredteams")
    .select("leader_id")
    .eq("id", reqRow.tid)
    .single();

  if (teamError) throw teamError;
  if (team.leader_id !== leaderId) {
    const err = new Error("Only the team leader can reject requests");
    err.code = "42501";
    throw err;
  }

  const { data, error } = await supabaseAdmin
    .from("teamrequest")
    .update({ status: "rejected" })
    .eq("id", requestId)
    .select()
    .single();

  if (error) throw error;
  return data;
};

export const deleteRequest = async (requestId, userId) => {
  const { data: reqRow, error: reqError } = await supabaseAdmin
    .from("teamrequest")
    .select("id, req_from, status")
    .eq("id", requestId)
    .maybeSingle();

  if (reqError) throw reqError;
  if (!reqRow) {
    const err = new Error("Team request not found");
    err.code = "P0002";
    throw err;
  }
  if (reqRow.req_from !== userId) {
    const err = new Error("You can only delete your own requests");
    err.code = "42501";
    throw err;
  }
  if (reqRow.status !== "pending") {
    const err = new Error("Only pending requests can be deleted");
    err.code = "22023";
    throw err;
  }

  const { error } = await supabaseAdmin
    .from("teamrequest")
    .delete()
    .eq("id", requestId);

  if (error) throw error;
};
