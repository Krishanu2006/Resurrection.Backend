import { validateInput, handleDbError } from "../../utils/http.js";
import { createUserSchema, updateUserSchema } from "./users.validation.js";
import {
  createAppUser,
  getUserWithTeams,
  updateAppUser,
  deleteAppUser
} from "./users.service.js";

export const createUser = async (req, res) => {
  const payload = validateInput(createUserSchema, req.body, res);
  if (!payload) return;

  if (!req.user?.email) {
    return res.status(400).json({
      success: false,
      message: "Authenticated account must have a verified email."
    });
  }

  try {
    const user = await createAppUser(req.user, payload);
    return res.status(201).json({
      success: true,
      message: "User created successfully.",
      data: { user }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to create user.");
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await getUserWithTeams(req.appUser);
    return res.status(200).json({
      success: true,
      data: { user }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to fetch user profile.");
  }
};

export const updateMe = async (req, res) => {
  const payload = validateInput(updateUserSchema, req.body, res);
  if (!payload) return;

  try {
    const user = await updateAppUser(req.appUser.id, payload);
    return res.status(200).json({
      success: true,
      message: "User details updated successfully.",
      data: { user }
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to update user details.");
  }
};

export const deleteMe = async (req, res) => {
  try {
    await deleteAppUser(req.appUser.id);
    return res.status(200).json({
      success: true,
      message: "User deleted successfully."
    });
  } catch (error) {
    return handleDbError(error, res, "Unable to delete user.");
  }
};
