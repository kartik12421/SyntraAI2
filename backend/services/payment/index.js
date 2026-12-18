import "dotenv/config";
import app from "./app.js";
import connectDb from "./config/db.js";

const port = process.env.PORT || 8004;

app.listen(port, () => {
  console.log(`payment service started at ${port}`);
  connectDb();
});
