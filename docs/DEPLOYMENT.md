# CivicShield AI — Deployment Guide

## 1. MongoDB Atlas Setup
1. Create a free M0 cluster at https://cloud.mongodb.com.
2. Create a database user with read/write privileges.
3. Under **Network Access**, allow your Render outbound IPs (or `0.0.0.0/0` for hackathon testing).
4. Copy the connection string:
   ```
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/civicshield?retryWrites=true&w=majority
   ```

## 2. Backend Deployment (Render)
1. Push this repository to GitHub (ensure `.env` files are gitignored).
2. In Render, choose **New → Blueprint** and point to this repo (uses `render.yaml`), OR create a **Web Service**:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables in Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<atlas connection string>`
   - `JWT_SECRET=<generated strong secret>`
   - `GROQ_API_KEY=<your groq api key>`
   - `GROQ_MODEL=openai/gpt-oss-120b`
   - `CLIENT_URL=https://civic-sheild-ai.vercel.app`
   - `ALLOW_DEMO_RESET=true` (set `false` outside hackathon demos)
4. *Note on Render file uploads:* Ephemeral local disks reset on redeploy. For long-term production photo retention, attach a persistent disk or switch Multer storage to S3/Cloudinary.

## 3. Frontend Deployment (Vercel)
Live frontend URL: [https://civic-sheild-ai.vercel.app/](https://civic-sheild-ai.vercel.app/)

1. Import the repository in Vercel.
2. Set **Root Directory** to `frontend`.
3. Build settings are auto-detected (`npm run build`, output `dist`). `frontend/vercel.json` handles React Router SPA rewrites.
4. Set Environment Variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com`
5. Deploy and copy the resulting Vercel URL into Render's `CLIENT_URL`, then redeploy Render if changed.

## 4. Seed Demo Accounts (Optional for Hackathon Demo)
From your local machine pointing at the Atlas URI in `backend/.env`:
```bash
cd backend
npm run seed:demo
```
