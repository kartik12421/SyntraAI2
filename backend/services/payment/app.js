import express from "express";
import paymentRouter from "./routes/payment.route.js";

const app = express();

//middlewares
app.use(express.json());

//routes
app.use("/", paymentRouter);

app.get("/", (req, res) => {
  res.status(200).json({ message: "welcome to payment" });
});

export default app;
