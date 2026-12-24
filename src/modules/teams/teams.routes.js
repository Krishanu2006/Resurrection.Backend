import { Router } from "express";
import {
  authenticateUser,
  attachAppUser,
  requireValidatedUser
} from "../../middleware/auth.middleware.js";
import {
  getOpenTeams,
  searchForTeams,
  listMyTeams,
  getTeam,
  createTeam,
  registerMayday,
  joinTeamByCode,
  updateTeam,
  registerTeam,
  retryTeamRegistrationEmails,
  addMember,
  removeMember,
  deleteTeam
} from "./teams.controller.js";

const router = Router();

// Public discovery routes
router.get("/open", getOpenTeams);
router.get("/search", searchForTeams);

// Authenticated user routes
router.use(authenticateUser, attachAppUser);

router.get("/my", listMyTeams);
router.post("/join", requireValidatedUser, joinTeamByCode);
router.get("/:teamId", getTeam);

// Validated user & leader routes
router.post("/", requireValidatedUser, createTeam);
router.post("/mayday/register", requireValidatedUser, registerMayday);
router.patch("/:teamId", requireValidatedUser, updateTeam);
router.post("/:teamId/register", requireValidatedUser, registerTeam);
router.post("/:teamId/registration-emails", requireValidatedUser, retryTeamRegistrationEmails);
router.post("/:teamId/members", requireValidatedUser, addMember);
router.delete("/:teamId/members/:userId", requireValidatedUser, removeMember);
router.delete("/:teamId", requireValidatedUser, deleteTeam);

export default router;
