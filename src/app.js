
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env.js";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/users/users.routes.js";
import teamRoutes from "./modules/teams/teams.routes.js";
import requestRoutes from "./modules/requests/requests.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";
import { healthController } from "./modules/health/health.controller.js";

export const createApp = ({ healthCheck = healthController } = {}) => {
  const app = express();
  const allowedOrigins = new Set([
    env.frontendUrl,
    "https://resurrection2k27.tech",
    "https://login.resurrection2k27.tech",
    "https://register.resurrection2k27.tech",
    "https://dashboard.resurrection2k27.tech",
    "https://admin.resurrection2k27.tech",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  ]);

  // Security middleware
  app.use(helmet());

  // Middleware
  app.use(cors({
    origin(origin, callback) {
      callback(null, !origin || allowedOrigins.has(origin));
    },
    credentials: true
  }));
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    if (
      origin &&
      !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
      !allowedOrigins.has(origin)
    ) {
      return res.status(403).json({
        success: false,
        message: "Requests from this origin are not allowed."
      });
    }
    next();
  });
  app.use(express.json());

  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/teams", teamRoutes);
  app.use("/api/requests", requestRoutes);
  app.use("/api/admin", adminRoutes);

  app.get("/health", healthCheck);
  app.get("/api/health", healthCheck);
  app.get("/api/health/inactivity", healthCheck);
  app.get("/", healthCheck);

  return app;
};

const app = createApp();
export default app;
