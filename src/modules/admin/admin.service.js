import { supabaseAdmin } from "../../config/supabase.js";

export const listAdminTeams = async ({ limit, offset, q, event, status }) => {
  let query = supabaseAdmin
    .from("registeredteams")
    .select("id, name, leader_id, event, status, members, teammembers(role, users(id, name, mail, phone, college))", { count: "exact" })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);

  if (q) query = query.ilike("name", `%${q}%`);
  if (event) query = query.eq("event", event);
  if (status) query = query.eq("status", status);

  const { data, error, count } = await query;
  if (error) throw error;
  return {
    teams: (data || []).map((team) => ({
      id: team.id,
      name: team.name,
      leader_id: team.leader_id,
      event: team.event,
      status: team.status,
      members: team.members,
      memberList: (team.teammembers || []).map(({ role, users }) => ({ role, ...(users || {}) }))
    })),
    total: count ?? 0
  };
};
