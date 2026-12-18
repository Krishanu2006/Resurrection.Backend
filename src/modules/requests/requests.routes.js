import { Router } from "express";
import {
  authenticateUser,
  attachAppUser,
  requireValidatedUser
} from "../../middleware/auth.middleware.js";
import {
  createRequest,
  getMyRequests,
  getTeamRequests,
  approveRequest,
  rejectTeamRequest,
  removeRequest
} from "./requests.controller.js";

const router = Router();

router.use(authenticateUser, attachAppUser, requireValidatedUser);

router.post("/", createRequest);
router.get("/my", getMyRequests);
router.get("/team/:teamId", getTeamRequests);
router.post("/:requestId/approve", approveRequest);
router.post("/:requestId/reject", rejectTeamRequest);
router.delete("/:requestId", removeRequest);

export default router;
