import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, ".env") });

// Single-process entrypoint: runs gateway + auth + chat + agent + payment
// together so the whole backend fits on one free hosting instance.
// Only the gateway port is public; the other services listen on localhost.

const AUTH_PORT = Number(process.env.AUTH_PORT || 8001);
const CHAT_PORT = Number(process.env.CHAT_PORT || 8002);
const AGENT_PORT = Number(process.env.AGENT_PORT || 8003);
const PAYMENT_PORT = Number(process.env.PAYMENT_PORT || 8004);
const GATEWAY_PORT = Number(process.env.PORT || 8000);

const localUrl = (port) => `http://127.0.0.1:${port}`;

const setDefault = (key, value) => {
  if (!process.env[key]) {
    process.env[key] = value;
  }
};

// Wire services to each other over localhost when no explicit URLs are given.
setDefault("AUTH_SERVICE", localUrl(AUTH_PORT));
setDefault("CHAT_SERVICE", localUrl(CHAT_PORT));
setDefault("AGENT_SERVICE", localUrl(AGENT_PORT));
setDefault("PAYMENT_SERVICE", localUrl(PAYMENT_PORT));
setDefault("AUTH_SERVICE_URL", localUrl(AUTH_PORT));
setDefault("CHAT_SERVICE_URL", localUrl(CHAT_PORT));

const [
  { default: gatewayApp },
  { default: authApp },
  { default: chatApp },
  { default: agentApp },
  { default: paymentApp },
  { default: connectAuthDb },
  { default: connectChatDb },
  { default: connectPaymentDb },
] = await Promise.all([
  import("./gateway/app.js"),
  import("./services/auth/app.js"),
  import("./services/chat/app.js"),
  import("./services/agent/app.js"),
  import("./services/payment/app.js"),
  import("./services/auth/config/db.js"),
  import("./services/chat/config/db.js"),
  import("./services/payment/config/db.js"),
]);

authApp.listen(AUTH_PORT, "127.0.0.1", () => {
  console.log(`auth service started at ${AUTH_PORT} (internal)`);
});

chatApp.listen(CHAT_PORT, "127.0.0.1", () => {
  console.log(`chat service started at ${CHAT_PORT} (internal)`);
});

agentApp.listen(AGENT_PORT, "127.0.0.1", () => {
  console.log(`agent service started at ${AGENT_PORT} (internal)`);
});

paymentApp.listen(PAYMENT_PORT, "127.0.0.1", () => {
  console.log(`payment service started at ${PAYMENT_PORT} (internal)`);
});

gatewayApp.listen(GATEWAY_PORT, "0.0.0.0", () => {
  console.log(`syntraai backend listening on port ${GATEWAY_PORT}`);
});

// The agent service does not use a database, so only these three connect.
await Promise.all([connectAuthDb(), connectChatDb(), connectPaymentDb()]);
