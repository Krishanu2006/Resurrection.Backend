import { healthService } from "./health.service.js";

const createInactivityReport = () => ({
  status: "not-observable",
  freePlanPauseWindowDays: 7,
  lastUserDatabaseActivityAt: null,
  estimatedPauseAt: null,
  recommendedAction: "Upgrade this project to Supabase Pro to prevent inactivity pauses.",
  message: "Supabase does not expose its inactivity countdown or last-activity timestamp through the project API. This read-only probe reports current connectivity only and does not guarantee that the project remains active."
});

export const createHealthController = ({
  checkSupabase = healthService.checkSupabase,
  now = () => new Date(),
  logger = console
} = {}) => async (_req, res) => {
  const checkedAt = now().toISOString();
  const inactivityReport = createInactivityReport();

  try {
    await checkSupabase();
    return res.status(200).json({
      success: true,
      status: "healthy",
      message: "Resurrection Backend and Supabase are reachable.",
      api: { status: "healthy" },
      supabase: { status: "healthy" },
      checkedAt,
      inactivityReport
    });
  } catch (error) {
    logger.error("Supabase health probe failed.", {
      code: error?.code ?? "UNKNOWN"
    });
    return res.status(503).json({
      success: false,
      status: "degraded",
      message: "Resurrection Backend is running, but Supabase is unavailable.",
      api: { status: "healthy" },
      supabase: { status: "unavailable" },
      checkedAt,
      inactivityReport
    });
  }
};

export const healthController = createHealthController();
