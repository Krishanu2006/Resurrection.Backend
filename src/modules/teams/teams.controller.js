import { validateInput, handleDbError } from "../../utils/http.js";
import {
  createTeamSchema,
  updateTeamSchema,
  addMemberSchema,
  listOpenTeamsQuerySchema,
  searchTeamsQuerySchema
} from "./teams.validation.js";
import {
  listOpenTeams,
  searchTeams,
  getMyTeams,
  getTeamById,
  createTeamTx,
  updateTeamDetails,
  registerTeamFinal,
  addMemberTx,
  removeMemberTx,
  deleteTeamTx
} from "./teams.service.js";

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
    return handleDbError(error, res, "Unable to create team.");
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
    const team = await registerTeamFinal(teamId, req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "Team registered successfully.",
      data: { team }
    });
  } catch (error) {
    return handleDbError(error, res, "Team does not meet registration member requirements.");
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
