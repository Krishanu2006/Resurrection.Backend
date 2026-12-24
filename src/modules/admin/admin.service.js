import { supabaseAdmin } from "../../config/supabase.js";

const ADMIN_PAGE_SIZE = 1000;
const providerLabels = {
  email: "Email",
  github: "GitHub",
  google: "Google"
};

const listAllAuthUsers = async (client) => {
  const users = [];
  for (let page = 1; ; page += 1) {
    const { data, error } = await client.auth.admin.listUsers({
      page,
      perPage: ADMIN_PAGE_SIZE
    });
    if (error) throw error;

    if (!Array.isArray(data?.users)) throw new Error("Supabase Auth returned an invalid account page.");
    const pageUsers = data.users;
    users.push(...pageUsers);
    if (pageUsers.length < ADMIN_PAGE_SIZE) break;
  }
  return users;
};

const listAllAppUsers = async (client) => {
  const users = [];
  for (let offset = 0; ; offset += ADMIN_PAGE_SIZE) {
    const { data, error } = await client
      .from("users")
      .select("id, auth_id, name, mail, college, participant_id")
      .order("id", { ascending: true })
      .range(offset, offset + ADMIN_PAGE_SIZE - 1);
    if (error) throw error;

    if (!Array.isArray(data)) throw new Error("Supabase returned an invalid application profile page.");
    const pageUsers = data;
    users.push(...pageUsers);
    if (pageUsers.length < ADMIN_PAGE_SIZE) break;
  }
  return users;
};

const listAllTeamMemberships = async (client) => {
  const memberships = [];
  for (let offset = 0; ; offset += ADMIN_PAGE_SIZE) {
    const { data, error } = await client
      .from("teammembers")
      .select("user_id, event, participant_event_id, registeredteams(registration_id)")
      .order("user_id", { ascending: true })
      .range(offset, offset + ADMIN_PAGE_SIZE - 1);
    if (error) throw error;

    if (!Array.isArray(data)) throw new Error("Supabase returned an invalid team membership page.");
    memberships.push(...data);
    if (data.length < ADMIN_PAGE_SIZE) break;
  }
  return memberships;
};

const registrationProvider = (user) => {
  const identityProviders = user.identities?.map((identity) => identity.provider).filter(Boolean);
  const providers = user.app_metadata?.providers?.length
    ? user.app_metadata.providers
    : identityProviders?.length
      ? identityProviders
      : [user.app_metadata?.provider || "email"];
  return [...new Set(providers)]
    .map((provider) => providerLabels[provider] || provider)
    .join(", ");
};

export const listAdminRegistrations = async (client = supabaseAdmin) => {
  const authUsers = await listAllAuthUsers(client);
  if (!authUsers.length) return [];

  const appUsers = await listAllAppUsers(client);
  const profilesByAuthId = new Map(
    appUsers
      .filter((user) => user.auth_id)
      .map((user) => [user.auth_id, user])
  );
  const membershipEvents = await listAllTeamMemberships(client);
  const eventsByUserId = new Map();
  for (const membership of membershipEvents) {
    const events = eventsByUserId.get(membership.user_id) || [];
    events.push({
      event: membership.event,
      participantEventId: membership.participant_event_id,
      teamRegistrationId: membership.registeredteams?.registration_id || ""
    });
    eventsByUserId.set(membership.user_id, events);
  }

  return authUsers.map((user) => {
    const profile = profilesByAuthId.get(user.id);
    return {
      id: user.id,
      email: user.email || "",
      name: profile?.name || user.user_metadata?.full_name || user.user_metadata?.name || "",
      college: profile?.college || user.user_metadata?.college_name || "",
      participantId: profile?.participant_id || "",
      competitionIds: profile ? (eventsByUserId.get(profile.id) || []) : [],
      provider: registrationProvider(user),
      createdAt: user.created_at,
      emailConfirmedAt: user.email_confirmed_at || null
    };
  });
};

export const listAdminTeams = async ({ limit, offset, q, event, status }) => {
  let query = supabaseAdmin
    .from("registeredteams")
    .select("id, registration_id, name, leader_id, event, status, members, teammembers(role, participant_event_id, users(id, name, mail, phone, college))", { count: "exact" })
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
      registration_id: team.registration_id,
      name: team.name,
      leader_id: team.leader_id,
      event: team.event,
      status: team.status,
      members: team.members,
      memberList: (team.teammembers || []).map(({ role, participant_event_id, users }) => ({
        role,
        participant_event_id,
        ...(users || {})
      }))
    })),
    total: count ?? 0
  };
};
