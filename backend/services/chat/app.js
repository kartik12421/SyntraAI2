import express from "express";
import chatRouter from "./routes/chat.routes.js";

const app = express();

//middlewares
app.use(express.json());

//routes
app.use("/", chatRouter);

app.get("/", (req, res) => {
  res.status(200).json({ message: "welcome to chat" });
});

export default app;
