
import express from "express";
import cors from "cors";
import helmet from "helmet";
import authRoutes from "./modules/auth/auth.routes.js";
import userRoutes from "./modules/users/users.routes.js";
import teamRoutes from "./modules/teams/teams.routes.js";
import requestRoutes from "./modules/requests/requests.routes.js";

const app = express();

// Security middleware
app.use(helmet());

// Middleware
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/requests", requestRoutes);

// Health check endpoints
const healthCheck = (req, res) => {
  res.status(200).json({
    success: true,
    message: "Resurrection Backend is running"
  });
};

app.get("/health", healthCheck);
app.get("/api/health", healthCheck);
app.get("/", healthCheck);

export default app;
