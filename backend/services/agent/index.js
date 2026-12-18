import "dotenv/config";
import app from "./app.js";
import connectDb from "./config/db.js";

const port = process.env.PORT || 8003;

app.listen(port, () => {
  console.log(`agent service started at ${port}`);
  connectDb();
});
