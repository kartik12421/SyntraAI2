import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.route.js";

const app = express();

//middlewares
app.use(express.json());
app.use(cookieParser());

// Routes are mounted at root because the gateway already proxies the /api/auth prefix.
app.use("/", authRouter);

app.get("/", (req, res) => {
  res.status(200).json({ message: "welcome to auth" });
});

export default app;
