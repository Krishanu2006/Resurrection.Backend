import { Router } from "express";
import { authenticateUser, attachAppUser } from "../../middleware/auth.middleware.js";
import { createUser, getMe, updateMe, deleteMe } from "./users.controller.js";

const router = Router();

router.post("/", authenticateUser, createUser);
router.get("/me", authenticateUser, attachAppUser, getMe);
router.patch("/me", authenticateUser, attachAppUser, updateMe);
router.delete("/me", authenticateUser, attachAppUser, deleteMe);

export default router;
