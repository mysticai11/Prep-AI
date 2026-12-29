# Kuon Live Updates Guide (Zero Server, $0 Forever)

Kuon stays **100% offline-first** and silently checks for additive updates when online (max once every 6 hours, or via **Settings → Live Updates → Check Now**).

## 1. Push New Weekly Plans, Syllabus Updates, or APK Alerts
Edit [live/kuon-live-pack.json](file:///c:/Users/singh/exam/live/kuon-live-pack.json) on `main`, bump `packVersion`, and push to GitHub:

```json
{
  "packVersion": 2,
  "updatedAtIso": "2027-02-01",
  "latestRelease": {
    "version": "1.2.0",
    "versionCode": 3,
    "apkUrl": "https://github.com/mysticai11/Prep-AI/releases/latest",
    "notes": "February presets and UI polish."
  },
  "hisWeeklyPresets": [],
  "herWeeklyPresets": [],
  "syllabusUpdates": [
    {
      "id": "live_jk_budget_2027",
      "mode": "his",
      "subject": "GA & J&K UT",
      "moduleOrUnit": "India GK",
      "title": "Union Budget 2027 Highlights",
      "note": "Key allocations, fiscal deficit target & new schemes.",
      "mins": 45,
      "exams": ["jkssb_ja", "jkpsi"]
    }
  ]
}
```

- Existing `SOLID` checkmarks and user-customized topics (`is_customized = 1`) are **never** overwritten.
- When `latestRelease.version` is newer than the installed app version, both phones show a quiet dot on Settings and a 1-tap **`Update vX.Y.Z Ready → Download APK`** button.

## 2. Send Private "Notes From You" (Never Stored in Public Repo)
1. Create a **Secret GitHub Gist** (never a public repo file) named `her-notes.json`:
   ```json
   {
     "notes": [
       {
         "id": "exam_day_2027_01",
         "forDateIso": "2027-01-14",
         "text": "You prepared steadily for this. Breathe, read carefully, and do your best today."
       }
     ]
   }
   ```
2. Copy the **Raw** HTTPS URL of the Gist and paste it into her **Settings → Live Updates → Private Notes URL** (or paste the JSON offline via **Paste Notes JSON**).
3. Date-pinned notes (`forDateIso`) automatically appear first on that exact day and light up her Rose envelope dot on **Today**.
