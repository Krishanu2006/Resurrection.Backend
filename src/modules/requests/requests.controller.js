import { validateInput, handleDbError } from "../../utils/http.js";
import { createRequestSchema } from "./requests.validation.js";
import {
  createTeamRequest,
  listMyRequests,
  listTeamRequests,
  approveRequestTx,
  rejectRequest,
  deleteRequest
} from "./requests.service.js";

const parseId = (raw, label, res) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ success: false, message: `Invalid ${label}.` });
    return null;
  }
  return id;
};

export const createRequest = async (req, res) => {
  const payload = validateInput(createRequestSchema, req.body, res);
  if (!payload) return;

  try {
    const request = await createTeamRequest(req.appUser.id, payload.tid);
    return res.status(201).json({
      success: true,
      message: "Team join request sent.",
      data: { request }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to create team request.");
  }
};

export const getMyRequests = async (req, res) => {
  try {
    const requests = await listMyRequests(req.appUser.id);
    return res.status(200).json({ success: true, data: { requests } });
  } catch (error) {
    return handleDbError(error, res, "Unable to fetch your requests.");
  }
};

export const getTeamRequests = async (req, res) => {
  const teamId = parseId(req.params.teamId, "teamId", res);
  if (!teamId) return;

  try {
    const requests = await listTeamRequests(teamId, req.appUser.id);
    return res.status(200).json({ success: true, data: { requests } });
  } catch (error) {
    return handleDbError(error, res, "Unable to fetch team requests.");
  }
};

export const approveRequest = async (req, res) => {
  const requestId = parseId(req.params.requestId, "requestId", res);
  if (!requestId) return;

  try {
    const membership = await approveRequestTx(requestId, req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "Request approved and user joined the team.",
      data: { membership }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to approve request.");
  }
};

export const rejectTeamRequest = async (req, res) => {
  const requestId = parseId(req.params.requestId, "requestId", res);
  if (!requestId) return;

  try {
    const request = await rejectRequest(requestId, req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "Request rejected.",
      data: { request }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to reject request.");
  }
};

export const removeRequest = async (req, res) => {
  const requestId = parseId(req.params.requestId, "requestId", res);
  if (!requestId) return;

  try {
    await deleteRequest(requestId, req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "Team request deleted."
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to delete team request.");
  }
};
