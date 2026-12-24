import { validateInput, handleDbError } from "../../utils/http.js";
import {
  createTeamSchema,
  updateTeamSchema,
  addMemberSchema,
  joinTeamByCodeSchema,
  listOpenTeamsQuerySchema,
  searchTeamsQuerySchema
} from "./teams.validation.js";
import {
  listOpenTeams,
  searchTeams,
  getMyTeams,
  getTeamById,
  createTeamTx,
  registerMaydayTx,
  joinTeamByCodeTx,
  updateTeamDetails,
  registerTeamFinal,
  getTeamRegistrationRecipients,
  addMemberTx,
  removeMemberTx,
  deleteTeamTx
} from "./teams.service.js";
import {
  assertRegistrationEmailConfigured,
  sendTeamRegistrationEmails
} from "./team-registration.email.js";

const parseTeamId = (rawId, res) => {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, message: "Invalid teamId." });
    return null;
  }
  return id;
};

export const getOpenTeams = async (req, res) => {
  const query = validateInput(listOpenTeamsQuerySchema, req.query, res);
  if (!query) return;

  try {
    const result = await listOpenTeams(query);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleDbError(error, res, "Unable to list open teams.");
  }
};

export const searchForTeams = async (req, res) => {
  const query = validateInput(searchTeamsQuerySchema, req.query, res);
  if (!query) return;

  try {
    const result = await searchTeams(query);
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    return handleDbError(error, res, "Unable to search teams.");
  }
};

export const listMyTeams = async (req, res) => {
  try {
    const teams = await getMyTeams(req.appUser.id);
    return res.status(200).json({ success: true, data: { teams } });
  } catch (error) {
    return handleDbError(error, res, "Unable to fetch user teams.");
  }
};

export const getTeam = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  try {
    const team = await getTeamById(teamId);
    return res.status(200).json({ success: true, data: { team } });
  } catch (error) {
    return handleDbError(error, res, "Unable to fetch team details.");
  }
};

export const createTeam = async (req, res) => {
  const payload = validateInput(createTeamSchema, req.body, res);
  if (!payload) return;

  try {
    const team = await createTeamTx(req.appUser.id, payload);
    return res.status(201).json({
      success: true,
      message: "Team created successfully.",
      data: { team }
    });
  } catch (error) {
    if (
      error?.code === "23505" &&
      String(error?.details || error?.message || "").includes("user_id, event")
    ) {
      return res.status(409).json({
        success: false,
        message: "You already belong to a team for this event."
      });
    }
    return handleDbError(error, res, "Unable to create team.");
  }
};

export const registerMayday = async (req, res) => {
  try {
    const registration = await registerMaydayTx(req.appUser.id);
    const team = registration?.team;
    if (!team?.id) {
      return res.status(500).json({ success: false, message: "Mayday registration could not be confirmed." });
    }
    if (!registration.created) {
      return res.status(200).json({
        success: true,
        message: "You are already registered for Mayday Protocol.",
        data: { team, emailDelivery: { total: 1, sent: 0, failed: 0 } }
      });
    }

    let emailDelivery = { total: 1, sent: 0, failed: 1 };
    try {
      const recipients = await getTeamRegistrationRecipients(team.id);
      emailDelivery = await sendTeamRegistrationEmails(team, recipients);
    } catch (error) {
      console.error("Mayday registration email could not be sent:", {
        teamId: team.id,
        code: error?.code
      });
    }

    const allEmailsSent = emailDelivery.failed === 0;
    return res.status(allEmailsSent ? 201 : 207).json({
      success: true,
      message: allEmailsSent
        ? `Mayday Protocol registration complete. Confirmation sent for registration ID ${team.id}.`
        : `Mayday Protocol registration is complete, but the confirmation email could not be sent. Registration ID: ${team.id}.`,
      data: { team, emailDelivery }
    });
  } catch (error) {
    if (error?.code === "42501") {
      return handleDbError(error, res, "A verified participant profile is required for Mayday Protocol registration.");
    }
    return handleDbError(error, res, "Unable to register for Mayday Protocol.");
  }
};

export const joinTeamByCode = async (req, res) => {
  const payload = validateInput(joinTeamByCodeSchema, req.body, res);
  if (!payload) return;

  try {
    const membership = await joinTeamByCodeTx(req.appUser.id, payload.inviteCode);
    return res.status(201).json({
      success: true,
      message: "You joined the team successfully.",
      data: { membership }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to join team with that invite code.");
  }
};

export const updateTeam = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  const payload = validateInput(updateTeamSchema, req.body, res);
  if (!payload) return;

  try {
    const team = await updateTeamDetails(teamId, req.appUser.id, payload);
    return res.status(200).json({
      success: true,
      message: "Team details updated.",
      data: { team }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to update team.");
  }
};

export const registerTeam = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  try {
    assertRegistrationEmailConfigured();
    const team = await registerTeamFinal(teamId, req.appUser.id);
    let recipients;
    try {
      recipients = await getTeamRegistrationRecipients(teamId);
    } catch (error) {
      console.error("Could not load team registration email recipients:", {
        teamId,
        code: error?.code
      });
      return res.status(207).json({
        success: true,
        message: "Team registered, but member email addresses could not be loaded. Contact the organizers.",
        data: {
          team,
          emailDelivery: { total: team.members, sent: 0, failed: team.members }
        }
      });
    }

    const emailDelivery = await sendTeamRegistrationEmails(team, recipients);
    const allEmailsSent = emailDelivery.failed === 0;
    return res.status(allEmailsSent ? 200 : 207).json({
      success: true,
      message: allEmailsSent
        ? `Team registered! Welcome emails with Team ID ${team.id} were sent to all ${emailDelivery.total} members.`
        : `Team registered, but welcome emails were sent to ${emailDelivery.sent} of ${emailDelivery.total} members. Please check Resend configuration and retry.`,
      data: { team, emailDelivery }
    });
  } catch (error) {
    if (error?.code === "EMAIL_NOT_CONFIGURED") {
      return res.status(503).json({ success: false, message: error.message });
    }
    return handleDbError(error, res, "Team does not meet registration member requirements.");
  }
};

export const retryTeamRegistrationEmails = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  try {
    assertRegistrationEmailConfigured();
    const team = await getTeamById(teamId);
    if (team.leader_id !== req.appUser.id) {
      const error = new Error("Only the team leader can resend registration emails.");
      error.code = "42501";
      throw error;
    }
    if (team.status !== "registered") {
      const error = new Error("Only registered teams can resend registration emails.");
      error.code = "22023";
      throw error;
    }

    const recipients = await getTeamRegistrationRecipients(teamId);
    const emailDelivery = await sendTeamRegistrationEmails(team, recipients);
    const allEmailsSent = emailDelivery.failed === 0;
    return res.status(allEmailsSent ? 200 : 207).json({
      success: true,
      message: allEmailsSent
        ? `Welcome emails were sent to all ${emailDelivery.total} team members.`
        : `Welcome emails were sent to ${emailDelivery.sent} of ${emailDelivery.total} members. Please retry after checking Resend.`,
      data: { emailDelivery }
    });
  } catch (error) {
    if (error?.code === "EMAIL_NOT_CONFIGURED") {
      return res.status(503).json({ success: false, message: error.message });
    }
    return handleDbError(error, res, "Unable to resend team registration emails.");
  }
};

export const addMember = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  const payload = validateInput(addMemberSchema, req.body, res);
  if (!payload) return;

  try {
    const membership = await addMemberTx(teamId, req.appUser.id, payload.userId);
    return res.status(201).json({
      success: true,
      message: "Member added successfully.",
      data: { membership }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to add member to team.");
  }
};

export const removeMember = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    return res.status(400).json({ success: false, message: "Invalid userId." });
  }

  try {
    const team = await removeMemberTx(teamId, req.appUser.id, targetUserId);
    return res.status(200).json({
      success: true,
      message: "Member removed successfully.",
      data: { team }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to remove member.");
  }
};

export const deleteTeam = async (req, res) => {
  const teamId = parseTeamId(req.params.teamId, res);
  if (!teamId) return;

  try {
    await deleteTeamTx(teamId, req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "Team deleted successfully."
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to delete team.");
  }
};
