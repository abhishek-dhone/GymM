# GymFit: Frontend (React)

Create React App, React Router 6, Axios, react-hot-toast.

## Run locally
```bash
npm install
cp .env.example .env     # REACT_APP_API_URL=http://localhost:5000/api/v1
npm start                # http://localhost:3000   (the API must be running)
npm test                 # unit tests
npm run build            # production build into /build
```
The API's `CLIENT_URL` must contain the URL you open in the browser (default `http://localhost:3000`).

## How login works
- `api/api.js`: one Axios instance. The access token lives **in memory**. On `401 TOKEN_EXPIRED` it calls
  `/auth/refresh` once (even if 5 requests fail together) and replays the failed request.
- `context/AuthContext.js`: on page load it asks the API for a new access token using the httpOnly cookie.
- `components/ProtectedRoute.js`: keeps guests and wrong roles out of pages (the real check is on the server).

## Deploy
Set `REACT_APP_API_URL` to your deployed API (including `/api/v1`). `vercel.json` / `public/_redirects`
make page refreshes work on Vercel / Netlify (single-page-app fallback).
