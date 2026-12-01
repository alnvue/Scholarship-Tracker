# Next steps: accounts, cloud sync, offline mode, and calendar sync

The app currently runs on one computer for one person: Flask and SQLite on your machine, and React in your browser. Everything below needs that to change, so here is the plan. **Order matters:** accounts and hosting (step 1) come first, because offline sync, Google Calendar, and email all depend on them.

---

## 1. User accounts and cloud sync (section 17)

**Goal:** sign in from any device and see the same scholarships, checklists, essays, files, and settings.

**Recommended approach:** keep the Flask API, host it online, and move the data from SQLite to PostgreSQL.

| Piece | Choice | Why |
|---|---|---|
| Hosting | A Python host with HTTPS (for example Render, Railway, or Fly.io) | Flask runs almost unchanged |
| Database | PostgreSQL (the host's managed database, or Supabase) | Many users at once, automatic backups |
| Database code | SQLAlchemy plus Alembic for migrations | Safe, versioned schema changes instead of `ALTER TABLE` |
| Sign-in | Email + password (hashed with `werkzeug.security` or argon2), session cookies (`HttpOnly`, `Secure`, `SameSite=Lax`) | Simple, no extra service |
| Files | S3-compatible storage (for example Cloudflare R2 or Supabase Storage), downloads through short-lived signed links | Attachments shouldn't live on the web server's disk |

**Steps**

1. Add a `users` table and a `user_id` column to every table (scholarships, requirements, catalog, essays, notifications, settings, resources, push subscriptions, achievements).
2. Add a `current_user()` check to every route. Every query filters by `user_id`, so nobody can read or change another person's records. Add tests that try to read someone else's data and expect 404.
3. Write a one-time import that copies your current `scholarships.db` into your new account (keep the SQLite file as a backup).
4. Replace `CORS(app)` with an allow-list containing only the real frontend address.
5. Move settings that are stored in the browser today (theme, layout, page width) into a per-user `settings` row, so they follow you across devices.
6. Build the frontend with `npm run build` and serve it from the same host, so the `/api` address keeps working without the Vite proxy.

**Environment variables (never committed):** `DATABASE_URL`, `SECRET_KEY`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `FRONTEND_ORIGIN`.

**Cloud backups:** the managed database's daily backups, plus an "Export everything" button (a ZIP with CSV and JSON files and your attachments).

---

## 2. Offline mode (section 18)

**Goal:** open the app with no internet, see your last-loaded data, keep working, and sync later without losing anything.

1. **Installable app (PWA):** add `manifest.webmanifest` and extend `public/sw.js` to cache the app's files, so the app opens offline.
2. **Local copy:** store scholarships, checklists, essays, and calendar data in IndexedDB (the `idb` package). Every page reads from it first and refreshes from the server when online.
3. **Change queue ("outbox"):** while offline, each change is saved in IndexedDB as a pending action. The top bar shows *"3 changes waiting to sync"* versus *"All changes synced"*, so local and synced changes are never confused.
4. **Syncing:** when the connection returns (`online` event, or Background Sync where the browser supports it), send pending actions in order. Each record carries `updated_at`. If the server copy changed in the meantime, keep both versions and ask which one to keep, never silently overwrite.
5. **Tests:** turn the network off in DevTools, make changes, turn it back on, and confirm every change arrives exactly once.

---

## 3. Google Calendar and Outlook (section 16)

What exists today:

- **Download (.ics):** works now in every calendar app. It's a one-time copy.
- **One-way subscription:** works now in Apple Calendar and Outlook on the same computer (`webcal://127.0.0.1:5000/api/calendar/feed.ics`). Once the app is hosted (step 1), give each user a private feed address with a secret token, for example `https://yourapp.example/api/calendar/<token>.ics`. Google Calendar can then subscribe too. Google refreshes subscribed calendars on its own schedule, which can take several hours.
- **Two-way sync:** not built. It requires:
  - Google: a Google Cloud project, an OAuth client, and the Calendar API with the `calendar.events` scope.
  - Microsoft: an app registration in Microsoft Entra ID, with Microsoft Graph and the `Calendars.ReadWrite` permission.
  - Storing each user's refresh token encrypted, creating a "Scholarship Tracker" calendar per user, writing events with stable IDs (so updates don't duplicate), and listening for changes (Google push channels or sync tokens, Graph delta queries).
  - **Environment variables:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MS_CLIENT_ID`, `MS_CLIENT_SECRET`, `OAUTH_REDIRECT_BASE`, `TOKEN_ENCRYPTION_KEY`.
  - Both require public HTTPS (step 1) for their sign-in redirects.

---

## 4. Email reminders (section 11)

Not built yet; you chose in-app and push notifications first. To add it:

1. Create a Gmail **app password** (Google Account → Security → 2-Step Verification → App passwords).
2. Set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD`, `REMINDER_EMAIL_TO` as environment variables (never in code).
3. Add an `email` channel in `reminders.py` next to push: send with Python's built-in `smtplib`, and record `emailed_at` on each notification so nothing is emailed twice.
4. Add an "Email" switch and a "Send test email" button in Settings → Reminders.

---

## 5. Engineering follow-ups (section 19)

- `python tests/test_backend.py` covers the backend. Add frontend tests with Vitest and React Testing Library (filters, checklist, editor commands).
- Run `npm run lint` before each commit.
- Delete files that are no longer used, once you're sure: `frontend/src/RichEditor.jsx`, `frontend/src/typography.js`, `frontend/src/Appearance.jsx`, `frontend/src/Scholarships.jsx`, and `frontend/src/Scholarship Tracker V1.jsx`.
