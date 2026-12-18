import "dotenv/config";
import app from "./app.js";
import connectDb from "./config/db.js";

const port = process.env.PORT || 8001;

app.listen(port, () => {
  console.log(`auth service started at ${port}`);
  connectDb();
});
