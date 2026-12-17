
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { fileURLToPath } from "node:url";
import authRoutes from "./modules/auth/auth.routes.js";

const app = express();

// Security middleware
app.use(helmet());

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(fileURLToPath(new URL("../frontend", import.meta.url))));

const sendFrontend = (req, res) => {
  res.sendFile(fileURLToPath(new URL("../frontend/index.html", import.meta.url)));
};

app.get("/auth/callback", sendFrontend);
app.get("/auth/reset-password", sendFrontend);
app.use("/api/auth", authRoutes);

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
