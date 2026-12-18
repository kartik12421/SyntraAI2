import "dotenv/config";
import app from "./app.js";
import connectDb from "./config/db.js";

const port = process.env.PORT || 8002;

app.listen(port, () => {
  console.log(`chat service started at ${port}`);
  connectDb();
});
