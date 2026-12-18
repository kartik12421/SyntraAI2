import express from "express";
import proxy from "express-http-proxy";
import cors from "cors";
import cookieParser from "cookie-parser";
import { getCurrentUser } from "./controllers/user.controller.js";
import protectRoute from "./middleware/auth.middleware.js";
import { proxyWithHeader } from "./utils/proxyWithHeader.js";
import morgan from "morgan";

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim().replace(/\/$/, ""))
  .filter(Boolean);

const app = express();

//middlewares
app.use(morgan("dev"));
app.use(express.json());
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header (curl, health checks, server-to-server)
      if (!origin) {
        return callback(null, true);
      }

      const normalized = origin.replace(/\/$/, "");
      return callback(null, allowedOrigins.includes(normalized));
    },
    credentials: true,
  }),
);
app.use(cookieParser());

// Proxy to auth service
app.use("/api/auth", proxy(process.env.AUTH_SERVICE));
app.use("/api/chat", protectRoute, proxyWithHeader(process.env.CHAT_SERVICE));
app.use("/api/me", protectRoute, getCurrentUser);
app.use("/api/agent", protectRoute, proxyWithHeader(process.env.AGENT_SERVICE));
app.use(
  "/api/payment",
  protectRoute,
  proxyWithHeader(process.env.PAYMENT_SERVICE),
);

//routes
app.get("/", (req, res) => {
  res.status(200).json({ message: "welcome to gateway v2" });
});

export default app;
