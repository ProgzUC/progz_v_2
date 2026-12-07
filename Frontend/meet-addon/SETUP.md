# Progz Google Meet Add-on (Topics + Attendance)

Meet cannot embed inside Progz. This add-on puts **Topics** and **Attendance** inside Meet’s side panel instead.

## App URLs

| Surface | Path |
| --- | --- |
| Side panel | `/meet-addon` |
| Main stage | `/meet-addon/mainstage` |

## Frontend env

```bash
VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER=123456789012
```

Use the **project number** (not project id) from Google Cloud.

## Backend

- `GET /api/trainer/meet-addon/context?meetingCode=xxx` (or `batchId=`)
- Trainer must be logged in (auth cookies). Production already uses `SameSite=None; Secure` when `COOKIE_SECURE` / `NODE_ENV=production`.

## GCP deploy (once)

1. Same Google Cloud project as Meet API (or a dedicated one).
2. Enable **Google Workspace Marketplace SDK** / Meet add-ons as per [Deploy a Meet add-on](https://developers.google.com/workspace/meet/add-ons/guides/deploy-add-on).
3. Host the Progz frontend on **HTTPS** (production URL).
4. Edit `meet-addon/deployment.json` — replace `YOUR_FRONTEND_ORIGIN`.
5. Create an **HTTP deployment** in Google Cloud console and paste that JSON.
6. Install the add-on for your Workspace org (admin / test install).
7. In a Meet call: **Activities (apps)** → **Progz Classroom**.

## Local preview (without Meet)

1. Sign in as trainer.
2. Open `http://localhost:5173/meet-addon?batchId=YOUR_BATCH_ID`
3. Meet SDK errors in console are expected outside Meet.

## Trainer flow

1. Open Progz classroom → **Join Meet** (popup).
2. In Meet → **Activities** → **Progz**.
3. Mark Topics / view Attendance in the Meet side panel.
