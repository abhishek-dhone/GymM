# Deploying GymFit (free): Render + MongoDB Atlas

**Result:** one public URL like `https://gymfit.onrender.com`. One Render service runs the API **and** serves the React app, so there is no CORS or cross-site cookie trouble.

**Free-tier facts (checked in December 2026, they can change):**
- **Render free web service:** no credit card, 750 free hours per month, **sleeps after 15 minutes without traffic**, and the first request after that takes about a minute.
- **Atlas free cluster:** 0.5 GB storage, one per project, and Atlas may pause idle free clusters (you just resume them).

**What I tested vs not:** I ran the exact build and start commands, the website routes, the production cookie and security headers, and a simulated HTTPS proxy locally, plus 135 API checks and 28 real-browser checks. I could **not** create your Render or Atlas accounts. If a step fails, paste me the log.

---

## Step 1: Put the new code on GitHub (10 min)
1. Copy everything from `GymM-deploy-ready.zip` into your local repo folder and overwrite. Your `.git` folder stays. Your `server/.env` stays (the zip has none).
2. In PowerShell, from the repo root:
   ```powershell
   git status
   ```
   **Stop if `.env` appears in the list.** It must not. (The new `.gitignore` blocks it.) Also confirm `node_modules` and `build` are not listed.
3. Commit and push:
   ```powershell
   git add .
   git commit -m "Batch 1-2: secure API, refresh tokens, new client, deployment setup"
   git push
   ```
4. On github.com, open the repo. You should see `client`, `server`, `README.md`, `DEPLOY.md`, `package.json`.

## Step 2: Prepare the database (Atlas, 10 min)
1. **Database Access, Add New Database User.**
   - Username: `gymm_prod`
   - Password: use **letters and numbers only** (about 24 characters). Special characters need URL-encoding and cause many connection errors.
   - Privileges: choose **Specific Privileges**, then role `readWrite` on database `gymm`.
2. **Network Access, Add IP Address, Allow access from anywhere (`0.0.0.0/0`).**
   - Why: Render's free tier has no single fixed IP.
   - Safe enough for now because the database still needs the username and password over TLS. Later you can replace it with Render's outbound ranges (Render dashboard, your service, **Connect**, **Outbound** tab).
3. **Database, Connect, Drivers**, and copy the connection string. It looks like:
   ```
   mongodb+srv://gymm_prod:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
   Put your password in, and add the database name `gymm` **before** the `?`:
   ```
   mongodb+srv://gymm_prod:YOURPASSWORD@cluster0.xxxxx.mongodb.net/gymm?retryWrites=true&w=majority
   ```
4. If the cluster says "Paused", click **Resume**.

## Step 3: Create the admin and demo data in Atlas (5 min)
Render's free tier has no shell, so you run the seed script **from your PC**, pointed at Atlas. In PowerShell:
```powershell
cd server
$env:MONGO_URI="mongodb+srv://gymm_prod:YOURPASSWORD@cluster0.xxxxx.mongodb.net/gymm?retryWrites=true&w=majority"
$env:ADMIN_EMAIL="your-email@example.com"
$env:ADMIN_PASSWORD="UseAStrongPassword-9"
$env:ADMIN_NAME="Your Name"
# $env:DNS_SERVERS="8.8.8.8,1.1.1.1"     # only if you get "querySrv ECONNREFUSED"
npm run seed:demo
```
Expected: `Admin created`, `Demo data ready`. Then clear the variables: close the PowerShell window.

Check in Compass that a database `gymm` now has `users`, `plans`, `classes`, `trainers`.
> Use a **different password** from the one on your PC, and remember this admin login for interviews.

## Step 4: Create the Render service (10 min)
1. Sign in at render.com with GitHub. No card is needed.
2. **New, Web Service**, then pick your `GymM` repo.
3. Fill in:

   | Field | Value |
   |---|---|
   | Name | `gymfit` (this becomes the URL; pick something unique if taken) |
   | Region | Closest to you (e.g. Singapore). Ideally near your Atlas cluster region |
   | Branch | `main` |
   | Root Directory | *(leave empty)* |
   | Runtime | Node |
   | Build Command | `npm run build` |
   | Start Command | `npm start` |
   | Instance Type | **Free** |
   | Health Check Path (Advanced) | `/health` |

4. **Environment variables** (Add each):

   | Key | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `SERVE_CLIENT` | `true` |
   | `MONGO_URI` | the full string from Step 2 |
   | `JWT_SECRET` | a long random value (see below) |
   | `APP_TIMEZONE` | `Asia/Kolkata` |

   Generate the secret in PowerShell:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Do **not** set `PORT`. Render provides it. Do **not** reuse your local secret.
5. Click **Create Web Service** and watch the **Logs**. The first build takes a few minutes. Success looks like:
   ```
   ✅ MongoDB connected: ...
   🚀 Server running on port 10000 (production)
   ```
   and Render shows **Live**.

## Step 5: Check it works (10 min)
Open your URL (the first load may take up to a minute).
- [ ] `https://YOUR-APP.onrender.com/health` shows `"database":"connected"`
- [ ] The home page loads with images, Pricing shows 3 plans
- [ ] Register a new member, you land on the dashboard
- [ ] **Press F5**: you are still logged in
- [ ] Buy a plan, enrol in a class
- [ ] Log out, log in as your **admin**: dashboard, members, attendance
- [ ] Send a message from **Contact**, read it under **Admin, Messages**
- [ ] Open the site on your phone

## If something fails
| Symptom | Likely cause and fix |
|---|---|
| Build fails | Open the build log, copy the first red error and send it to me |
| `MongoServerSelectionError` or "could not connect" | Atlas Network Access missing `0.0.0.0/0`, wrong password, missing `gymm` in the URI, or cluster paused |
| "Missing required environment variables" | A key is misspelled or missing on Render (Environment tab) |
| `JWT_SECRET must be at least 32 characters` | Use the generated secret |
| Site shows JSON `{"message":"...API is running"}` | `SERVE_CLIENT` is not exactly `true` |
| Log says `has no build` | The build step did not finish; check the Build Command is `npm run build` |
| Page refresh gives 404 | Same as above (`SERVE_CLIENT`) |
| Login works but reload logs you out | Make sure you opened the **https** URL, not an http one |
| Images missing on hero sections | Hard refresh (Ctrl+Shift+R). Unsplash must be reachable |
| Everything is slow after a while | Normal free-tier sleep (first request about a minute) |

## After it is live
1. Put the URL in `README.md` (the `Live demo` line), commit and push.
2. Add it to your resume and LinkedIn.
3. **Tell interviewers about the sleep:** "It is on a free tier, so open it a minute before we start." Or use a free uptime monitor (e.g. UptimeRobot) that pings `/health` every 5 minutes. Check its current free terms. Note that a service that never sleeps uses about 720 of your 750 free hours.
4. **Updating the site:** change code, `git push`, and Render redeploys automatically. Changing an environment variable also redeploys. You can roll back from the Render dashboard (Events).
5. **Security to-do:** rotate the old database password you pasted in chat earlier (Atlas, Database Access, Edit), keep `.env` out of Git, and later narrow Atlas access to Render's outbound IP ranges.

## Free-tier limits to remember
- Atlas free: 0.5 GB, about 100 operations per second, may pause when idle.
- Render free: sleeps after 15 idle minutes, 750 hours per month per workspace, no shell, local files are lost on redeploy (we keep everything in Atlas, so that is fine).
- When we add payments or chat later, the Content-Security-Policy in `server/app.js` will need those services' hosts added.
