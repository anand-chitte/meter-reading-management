# Metering Field Worker

The Expo app lets field workers sign in, download active-month meter work, save meter photos and optional readings/remarks on-device, and manually sync queued submissions when they have a reliable connection.

## Configure and run

Set `EXPO_PUBLIC_API_URL` to the reachable backend base URL before starting Expo. For example, use the machine's LAN address for a physical device; `localhost` refers to the device itself.

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.7:8081"
npm start
```

Sign-in and token refresh require network access. The backend determines the active work year and month; the app does not use the phone's clock to select assignments. The last active period received from the backend is cached with assignments in SQLite, so offline work stays scoped to that server-defined period until the next sync. Drafts are stored in SQLite, photos are copied into the app's document storage, and credentials are held in SecureStore. The app does not sync in the background: use **Sync now** to refresh active-month assignments and upload queued readings. Failed uploads remain queued for another manual attempt.

Each submission requires 1–5 JPEG photos. Photos are resized/compressed locally before saving; the reading and remark are optional. The backend accepts submissions only for the current work month and limits each photo to 5 MB.
