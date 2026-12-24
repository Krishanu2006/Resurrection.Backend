import { Router } from "express";
import { adminLogin, getAdminRegistrations, getAdminTeams } from "./admin.controller.js";
import { requireAdminSession } from "./admin.auth.js";

const router = Router();

router.post("/login", adminLogin);
router.get("/registrations", requireAdminSession, getAdminRegistrations);
router.get("/teams", requireAdminSession, getAdminTeams);

export default router;
