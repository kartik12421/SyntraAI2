import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cert, getApps, initializeApp } from "firebase-admin/app";

// Reads the service account from the FIREBASE_SERVICE_ACCOUNT env var
// (raw JSON or base64-encoded JSON). Falls back to securityKey.json for local dev.
const loadServiceAccount = () => {
  const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT;

  if (fromEnv) {
    const trimmed = fromEnv.trim();
    const json = trimmed.startsWith("{")
      ? trimmed
      : Buffer.from(trimmed, "base64").toString("utf8");
    return JSON.parse(json);
  }

  const keyPath = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "../securityKey.json",
  );
  return JSON.parse(fs.readFileSync(keyPath, "utf8"));
};

export const app =
  getApps()[0] ??
  initializeApp({
    credential: cert(loadServiceAccount()),
  });
