# Deploying SyntraAI for free (Render + Vercel + Cloudinary)

This project used to run on AWS ECS (backend), ECR (images), S3 (frontend + generated files) and CloudFront. It now runs entirely on free tiers:

| Piece | Old (AWS) | New (free) |
| --- | --- | --- |
| Frontend (React + Vite) | S3 + CloudFront | **Vercel** (or Netlify / Cloudflare Pages) |
| Backend (gateway + auth + chat + agent + payment) | 5 ECS services + ECR | **Render** free Docker web service, all 5 services in one process |
| Generated PDF/PPT/image files | S3 bucket | **Cloudinary** (free tier, signed URLs) |
| Chat file upload (PDF/image attachments) | Multer → local disk | **Multer memory storage** (processed in memory, no disk writes) |
| Sessions / cache / rate limits | local Docker Redis | **Upstash Redis** free tier |
| MongoDB | Atlas | Atlas (unchanged, free M0 works) |
| Vector DB | Qdrant Cloud | **Pinecone** free tier (serverless index, auto-created) |
| Auth | Firebase | Firebase (unchanged, free Spark plan works) |

No AWS account, ECR, ECS, S3, CloudFront or AWS SDK is needed anymore. The `@aws-sdk/*` packages were removed from `backend/services/agent/package.json` and replaced with `cloudinary`.

---

## What changed in the code

- **Single-process backend**: each service now has `app.js` (exports the Express app) and `index.js` (standalone entrypoint). `backend/server.js` starts all five apps in one Node process: the gateway listens on `PORT` (public), and auth/chat/agent/payment listen on `127.0.0.1:8001-8004` (internal only, no env vars needed for service URLs).
- **Cloudinary storage**: `config/s3.js`, `uploadOnS3.js`, `getFromS3.js`, `config/storage.js` were replaced by:
  - `backend/services/agent/config/cloudinary.js` — configures the Cloudinary SDK from env vars.
  - `backend/services/agent/utils/uploadFile.js` — uploads a buffer via `cloudinary.uploader.upload_stream` into the `syntraai/` folder as an **authenticated** asset (images use `resource_type: "image"`, PDF/PPTX use `resource_type: "raw"`).
  - `backend/services/agent/utils/getFileUrl.js` — builds a signed delivery URL (`type: "authenticated"`, `sign_url: true`).
  - Used by `pdf.agent.js`, `ppt.agent.js` and `imageGen.agent.js`.
- **Multer**: `backend/services/agent/config/multer.js` now uses `multer.memoryStorage()` instead of writing to `./temp`. `pdfRag.agent.js` and `imgAnalyzer.agent.js` read `state.file.buffer` directly, so attachments never touch the ephemeral disk of free hosts. The file filter (PDF/images only) and 20 MB limit are unchanged.
  - User attachments are **not** stored in Cloudinary — they are only needed while the agent answers, so they stay in memory and are discarded. Cloudinary stores the generated artifacts (PDF, PPTX, images).
- **Firebase Admin**: `backend/services/auth/config/firebase.js` reads the service account from the `FIREBASE_SERVICE_ACCOUNT` env var (raw JSON or base64), so no secret file is needed in the Docker image. It still falls back to `securityKey.json` for local dev.
- **CORS**: `FRONTEND_URL` accepts one or more comma-separated origins.
- **DB URIs**: auth/chat/payment use `MONGODB_URI` by default, with optional `AUTH_MONGODB_URI`, `CHAT_MONGODB_URI`, `PAYMENT_MONGODB_URI` overrides.
- **Deployment files added**: `backend/Dockerfile`, `backend/.dockerignore`, `render.yaml`, `backend/.env.example`, `frontend/.env.example`, `.github/workflows/ci.yml`. The old AWS workflow `.github/workflows/deploy.yml` was removed.
- The original per-service Dockerfiles and `backend/docker-compose.yml` are kept for local development.

---

## Before you start: rotate your secrets

Your local `.env` files and `backend/services/auth/securityKey.json` contain live credentials (MongoDB, Groq/Google/OpenRouter/Tavily, Pinecone, Razorpay, Firebase, and the old AWS keys). If this code was ever pushed to GitHub or shared, rotate/regenerate every one of those keys and delete the old AWS access key. Never commit `.env` files or `securityKey.json`.

---

## Step 1 — Cloudinary (replaces S3)

1. Sign up for free at [cloudinary.com](https://cloudinary.com) and open the **Dashboard**.
2. Copy these three values from the "Product Environment Credentials" section:
   - **Cloud name** → `CLOUDINARY_CLOUD_NAME`
   - **API Key** → `CLOUDINARY_API_KEY`
   - **API Secret** → `CLOUDINARY_API_SECRET`
3. (Optional) If you later get `401`/blocked responses when downloading generated PDF/PPT files, open **Settings → Security** and allow delivery of PDF and ZIP files (new Cloudinary accounts disable it by default).
4. No bucket or folder needs to be created manually: uploads go into the `syntraai` folder automatically.

> Free plan gives ~25 monthly credits (storage + transformations + bandwidth), which is plenty for generated documents and images.

## Step 2 — Upstash Redis (sessions, rate limits, chat memory cache)

1. Sign up at Upstash and **Create Database** (choose the region closest to you, e.g. Singapore/Mumbai; TLS stays enabled).
2. Copy the Redis URL shown in the console, it looks like:
   `rediss://default:<password>@<host>.upstash.io:6379`
   (If you only have the REST URL and token, the TCP password is the REST token itself: `rediss://default:<REST_TOKEN>@<host>:6379`. Use that as `REDIS_URL`, not the `https://` REST URL.)
3. Use it as `REDIS_URL`.

## Step 3 — Deploy the backend on Render (free)

1. Push this repository to GitHub.
2. On [Render](https://render.com) choose **New → Blueprint**, connect the repo, and apply the detected `render.yaml`.
3. Render will ask for the values of the env vars marked `sync: false`:

   | Env var | Value |
   | --- | --- |
   | `CLOUDINARY_CLOUD_NAME` | from Step 1 |
   | `CLOUDINARY_API_KEY` | from Step 1 |
   | `CLOUDINARY_API_SECRET` | from Step 1 |
   | `FRONTEND_URL` | Your Vercel URL (set later in Step 4, e.g. `https://syntraai.vercel.app`) |
   | `MONGODB_URI` | MongoDB Atlas URI, e.g. `mongodb+srv://user:pass@cluster0.xxxxx.mongodb.net/syntraai` |
   | `REDIS_URL` | Upstash URL from Step 2 |
   | `FIREBASE_SERVICE_ACCOUNT` | Base64 of `backend/services/auth/securityKey.json` (see below) |
   | `GROQ_API_KEY` | same as before |
   | `GOOGLE_API_KEY` | same as before |
   | `OPENROUTER_API_KEY` | same as before |
   | `TAVILY_API_KEY` | same as before |
   | `PINECONE_API_KEY` | Pinecone API key (from Pinecone dashboard → API keys) |
   | `PINECONE_INDEX_NAME` | `syntraai-pdf-rag` (index is auto-created on first PDF chat if missing) |
   | `RAZORPAY_API_KEY` | same as before (use live keys when ready) |
   | `RAZORPAY_API_SECRET` | same as before |

   Encode the Firebase service account:
   - PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("backend/services/auth/securityKey.json"))`
   - Linux/macOS: `base64 -w0 backend/services/auth/securityKey.json`
   - Or paste the raw JSON (single line) — both are accepted.

4. **Keeping your existing data**: the old setup used four separate databases (`auth`, `CHAT`, `agent`, `payment`). If you want to keep that data, add these env vars in Render (and remove/ignore `MONGODB_URI`):
   - `AUTH_MONGODB_URI=.../auth`
   - `CHAT_MONGODB_URI=.../CHAT`
   - `PAYMENT_MONGODB_URI=.../payment`

   The agent service does not use MongoDB in the single-process setup. For a fresh start, a single `MONGODB_URI` is enough — it is fine for all collections to live in one database.
5. After deployment, note your backend URL, e.g. `https://syntraai-backend.onrender.com`. Opening it in a browser should return `{"message":"welcome to gateway v2"}`.
6. If you prefer not to use the Blueprint, create a **Web Service** manually: Docker runtime, root directory `backend`, Dockerfile `Dockerfile`, free plan, health check path `/`, and add the same env vars plus `NODE_ENV=production`. Render injects `PORT` automatically.

## Step 4 — Deploy the frontend on Vercel (free)

1. On [Vercel](https://vercel.com) choose **Add New → Project** and import the same repo.
2. Set **Root Directory** to `frontend` (Framework preset: Vite; build `npm run build`, output `dist`).
3. Add environment variables:
   ```
   VITE_FIREBASE_API_KEY=<your Firebase web API key>
   VITE_SERVER_URL=https://syntraai-backend.onrender.com
   VITE_RAZORPAY_API_KEY=<your Razorpay key id>
   ```
   (`VITE_SERVER_URL` must be the Render URL with no trailing slash.)
4. Deploy and note your frontend URL, e.g. `https://syntraai.vercel.app`.
5. Go back to Render → your service → **Environment** and set
   `FRONTEND_URL=https://syntraai.vercel.app` (comma-separate multiple origins if needed, e.g. add `http://localhost:5173`). Save — Render restarts automatically.
6. **Firebase Console → Authentication → Settings → Authorized domains → Add domain**: add your Vercel domain (e.g. `syntraai.vercel.app`). Without this, Google sign-in fails with `auth/unauthorized-domain`.

Netlify or Cloudflare Pages work too: base directory `frontend`, build command `npm run build`, publish directory `dist`, same three env vars.

---

## Verify

1. `https://<render-url>/` → `{"message":"welcome to gateway v2"}`.
2. Open the Vercel site → **Continue with Google** → sign in.
3. Create a chat, ask something, and test a PDF/PPT/image generation request to confirm the Cloudinary signed URLs open correctly.
4. Upload a PDF or image in the chat to confirm the Multer memory upload path works.

---

## Free-tier notes and caveats

- **Cold starts**: Render free web services spin down after ~15 minutes without traffic; the next request takes roughly 30–60 seconds. Subsequent requests are normal speed. You can optionally ping `https://<render-url>/` every 10–14 minutes with a free uptime monitor (e.g. cron-job.org, UptimeRobot) to keep it warm. One service running 24/7 fits inside Render's 750 free instance-hours/month.
- **Why one backend service?** Render's 750 free hours are shared across free services. Five separate services would burn the quota almost immediately and each would cold-start independently. Running all five microservices in one process keeps it free and fast; `backend/server.js` handles this — no code changes needed if you later move back to separate deployments (set `AUTH_SERVICE`, `CHAT_SERVICE`, `AGENT_SERVICE`, `PAYMENT_SERVICE`, `AUTH_SERVICE_URL`, `CHAT_SERVICE_URL` and run each `index.js`).
- **Single instance / memory**: the free Render instance has 512 MB RAM. All five Express apps together are light, but a 20 MB PDF upload combined with LLM calls is the heaviest workload (Multer now holds the file in memory while it is processed). If you hit memory limits, upgrade to a paid instance or split the agent service out.
- **Cloudinary cleanup**: generated files stay in the `syntraai` folder in your Cloudinary Media Library. Signed authenticated URLs do not expire on their own (the "expires in 24 hours" messages were removed). You can delete old files from the Cloudinary console periodically, or add a cleanup job/cron (Cloudinary Admin API) if the folder grows large.
- **Cross-site cookies**: the auth cookie is `Secure; SameSite=None`, which works in Chrome/Edge for `vercel.app` → `onrender.com`. Safari and Firefox may block third-party cookies, in which case sign-in can fail there. Using a custom domain or proxying `/api` through the frontend host solves it.
- **Upstash free tier**: plenty for sessions/rate limits, but check the current request limits on their pricing page.
- **Uploads**: the gateway proxy limit is 25 MB and multer allows 20 MB; this is unrelated to hosting and works on Render.
- **Local development**:
  - Unified: copy `backend/.env.example` → `backend/.env`, fill values, install deps (`npm install` in `backend` and each of `backend/gateway`, `backend/services/*`), then `cd backend && npm start` or `npm run dev`.
  - Or run each service separately as before (`cd backend/services/auth && npm run dev`, etc.) using each service's existing `.env`.
  - Frontend: copy `frontend/.env.example` → `frontend/.env`, then `cd frontend && npm install && npm run dev`.
