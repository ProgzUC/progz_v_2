# Progz Meet Add-on — GCP Console steps

Project: `seyal-dm-uploads`  
Frontend origin: `https://progz.urbancode.in`

## 0) Deploy frontend first

Meet loads `https://progz.urbancode.in/meet-addon`.  
Push/deploy the Frontend that contains `/meet-addon` before testing in Meet.

Set production env:

```bash
VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER=<NUMBER from GCP Home>
```

GCP Home → Project info → **Project number**.

## 1) Enable APIs

1. Open: https://console.cloud.google.com/welcome?project=seyal-dm-uploads  
2. Search **Google Workspace Marketplace SDK** → **Enable**  
3. Search **Google Workspace add-ons API** → **Enable**

## 2) Create HTTP deployment

1. APIs & Services → **Google Workspace Marketplace SDK**  
2. Tab **HTTP deployments** → **Create new deployment**  
3. Deployment ID: `progz-classroom-meet`  
4. Paste JSON from `deployment.json` (already filled for progz.urbancode.in)  
5. **Submit**

## 3) App configuration

1. Marketplace SDK → **App configuration**  
2. App integration → **Google Workspace add-on**  
3. Deploy using **cloud deployment resource** → select `progz-classroom-meet`  
4. **Save**

## 4) Install for testing

1. Marketplace SDK → **HTTP deployments**  
2. Row `progz-classroom-meet` → **Install** (for your Google account)  
3. Open Meet → **Activities** → **Progz Classroom**

## Ready JSON (same as deployment.json)

```json
{
  "addOns": {
    "common": {
      "name": "Progz Classroom",
      "logoUrl": "https://progz.urbancode.in/favicon.ico"
    },
    "meet": {
      "web": {
        "sidePanelUrl": "https://progz.urbancode.in/meet-addon",
        "supportsScreenSharing": false,
        "addOnOrigins": [
          "https://progz.urbancode.in",
          "https://www.progz.urbancode.in"
        ],
        "logoUrl": "https://progz.urbancode.in/favicon.ico",
        "darkModeLogoUrl": "https://progz.urbancode.in/favicon.ico"
      }
    }
  }
}
```
