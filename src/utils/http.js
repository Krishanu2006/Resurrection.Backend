/**
 * Validates req.body (or any target) against a Zod schema and sends 400 on failure.
 */
export const validateInput = (schema, data, res) => {
  const result = schema.safeParse(data);
  if (!result.success) {
    res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
    return null;
  }
  return result.data;
};

/**
 * Maps PostgreSQL / Supabase errors to clean HTTP status codes and messages.
 */
export const handleDbError = (error, res, fallbackMessage = "Operation failed.") => {
  const code = error?.code;
  const message = error?.message || fallbackMessage;

  if (code === "P0002") {
    return res.status(404).json({ success: false, message });
  }
  if (code === "42501") {
    return res.status(403).json({ success: false, message });
  }
  if (code === "23505") {
    return res.status(409).json({
      success: false,
      message: error?.details || message || "Resource already exists."
    });
  }
  if (code === "23514" || code === "22023" || code === "23503") {
    return res.status(400).json({ success: false, message });
  }

  console.error("Database/RPC error:", { code, message, details: error?.details });
  return res.status(500).json({ success: false, message: fallbackMessage });
};
