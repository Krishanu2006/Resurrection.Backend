import { Router } from "express";
import { adminLogin, getAdminTeams } from "./admin.controller.js";
import { requireAdminSession } from "./admin.auth.js";

const router = Router();

router.post("/login", adminLogin);
router.get("/teams", requireAdminSession, getAdminTeams);

export default router;
