# Scholarship-Tracker

Full-stack scholarship management application built with React, Python (Flask), and SQLite. It tracks scholarship deadlines, requirements, application statuses, and submission dates in one place, and includes a browser extension that clips scholarship details straight from a web page.

## Screenshots

![Light theme](screenshot/light.png)
![Dark theme](screenshot/dark.png)
![Ocean theme](screenshot/ocean.png)
![Forest theme](screenshot/forest.png)
![Profile](screenshot/Scholarship%20Tracker%20Profile.png)
![Shop banners](screenshot/Scholarship%20Tracker%20Shop%20PT%201.png)
![Shop picture borders](screenshot/Scholarship%20Tracker%20Shop%20PT%202.png)

## Features

- Add, edit, and delete scholarships (name, provider, amount, link, description, requirements)
- Application window with open date, deadline, and winner announcement date, plus a live status badge (Opens in X days, Closes in X days, Closed)
- Application status in five stages (Researched, In Progress, Submitted, Awarded, Declined) with an automatic submission date and a status history
- A requirements checklist for every scholarship (personal statement, essays, resume, recommendation letters, transcript, and more) with due dates, notes, file attachments, and a completion percentage
- Follow-up dates and award information (amount awarded, notes)
- Scholarship Database: every scholarship you're tracking, ordered by status (Researched, In Progress, Submitted, Awarded, Declined) until you pick another sort
- My Scholarships: the ones you've submitted or been awarded, added automatically when you change the status
- Search and filters on both pages: keywords, sponsor, major, location, education level, GPA, citizenship, award amount and type, deadline, and status, with suggestions, active-filter chips, Clear all, and sorting
- A search box in the top bar that searches My Scholarships and the database at once (press / to jump to it)
- Duplicate protection: the same scholarship from the same sponsor can't be added twice
- Reminders for deadlines, unfinished requirements, recommendation letters, essays, submission, award announcements, and your own follow-up dates. Choose when (30, 14, 7, 3, 1 days before, or on the day) and which kinds. Each reminder is sent once, and missed ones catch up the next time the app runs.
- In-app notifications (the bell in the top bar) and optional browser push notifications
- Dashboard with "What to do next", an application pipeline, funding totals, and completion
- Analytics: researched, started, submitted, and awarded counts, award rate, potential and awarded funding, average completion, deadlines and submissions by month, plus a CSV report and a print or PDF view
- Research Hub: trusted, official places to find scholarships and aid (each link checked against the official site), with your own notes and resources
- Profile with a picture, school, and major. Birth date, email, and phone are encrypted before they are stored, and other websites can't reach the app
- Shop: spend the coins from achievements on profile banners and picture borders
- Optional achievements for milestones such as your first submission (turn them off in Settings)
- Calendar export: download an .ics file, or subscribe so your calendar app stays up to date
- Materials Library with a Google Docs-style essay editor (Tiptap), autosave, real pages (Letter or A4), footnotes, page numbers, page breaks, word count, zoom, printing, Word and Google Docs shortcuts (press Ctrl+/ for the list), and downloads as PDF, PNG, or JPEG
- Four themes: Light, Dark, Ocean, Forest
- Browser extension that pulls the name, amount, deadline, and eligibility from the page you are viewing
- Auto-refreshing list and an offline warning when the backend is not running
- Terminal version of the app (`main.py`)

## Tech Stack

- **Frontend:** React (Vite), Tiptap editor
- **Backend:** Python, Flask
- **Database:** SQLite
- **Extension:** JavaScript (Manifest V3)
- **Tools:** Git, GitHub

## How to Run

**1. Backend**

```
pip install flask pywebpush cryptography
python app.py
```

`pywebpush` is only needed for push notifications, and `cryptography` only for the private details in your profile. Everything else works without them.

The API runs at http://127.0.0.1:5000. The SQLite database is created automatically on first run.

**2. Frontend** (in a second terminal)

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 in your browser.

**3. Browser extension (optional)**

1. Open `edge://extensions` (or `chrome://extensions`) and turn on Developer mode.
2. Click **Load unpacked** and choose the `extension` folder.
3. Pin **Scholarship Clipper**, open a scholarship page with the backend running, and click the icon.
4. Review the auto-filled fields and click **Save to tracker**.

After the extension's files change, click the reload arrow on its card on the extensions page. If you moved the project folder, remove the extension and load it again.

The clipper guesses fields from the page text, so always check the amount and deadline against the official page before saving.

## Notifications

- **In the app:** reminders appear under the bell. The server checks every 30 minutes while `python app.py` is running.
- **Push notifications:** open **Settings → Push notifications → Turn on**, then allow notifications in the browser. The first time, the server creates a private key pair in the `secrets` folder (kept out of Git). To tell push services how to reach you, you can set `VAPID_CONTACT=mailto:you@example.com` before starting the server.
- **Email:** not built yet. See `docs/next-steps-plan.md` for the setup steps.

## Calendar

- **Download:** Calendar → Add to my calendar → Apple / Outlook or Google (.ics). This is a one-time copy.
- **Subscribe:** in the same panel, use **Subscribe in my calendar app** (or `webcal://127.0.0.1:5000/api/calendar/feed.ics`). Apple Calendar and Outlook on the same computer re-check it while the server runs. Google Calendar can't reach your own computer, so use the download for Google.
- **Two-way sync with Google or Outlook:** not built yet. It needs accounts and online hosting (see the plan).

## Tests

```
python tests/test_backend.py
```

The tests use a temporary database, so your real data is never touched.

## Privacy

- The server only answers requests from this computer, and refuses requests that come from other websites.
- Birth date, email, and phone are encrypted with a key in the `secrets` folder. Neither that folder nor the database is ever pushed to GitHub. When you back up `scholarships.db`, copy `secrets` too, and keep them somewhere private.

## What's next

Accounts and cloud sync, offline mode, Google and Outlook sync, and email reminders are planned in [`docs/next-steps-plan.md`](docs/next-steps-plan.md).

## Terminal Version

```
python main.py
```

## API

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/scholarships` | List all scholarships |
| POST | `/api/scholarships` | Add a scholarship |
| PUT | `/api/scholarships/<id>` | Edit a scholarship |
| PUT | `/api/scholarships/<id>/status` | Change application status |
| DELETE | `/api/scholarships/<id>` | Delete a scholarship (and its checklist and files) |
| GET | `/api/scholarships/<id>` | One scholarship with its status history |
| GET | `/api/statuses` | The five application statuses |
| GET, POST | `/api/scholarships/<id>/requirements` | List or add checklist items |
| PUT, DELETE | `/api/requirements/<id>` | Edit or delete a checklist item |
| POST, GET, DELETE | `/api/requirements/<id>/attachment` | Attach, download, or remove a file (PDF, Word, text, or image, up to 10 MB) |
| GET | `/api/requirements/upcoming` | Unfinished checklist items with due dates |
| GET, POST | `/api/catalog` | List or add Scholarship Database listings |
| PUT, DELETE | `/api/catalog/<id>` | Edit or remove a listing |
| PUT | `/api/catalog/<id>/researched` | Mark a listing researched |
| POST | `/api/catalog/<id>/save` | Copy a listing into your tracker |
| GET, POST, PUT, DELETE | `/api/essays` | Materials Library essays |
| GET | `/api/notifications` | In-app notifications and the unread count |
| POST | `/api/notifications/<id>/read`, `/api/notifications/read-all` | Mark notifications read |
| POST | `/api/reminders/check` | Create any reminders that are due now |
| GET, PUT | `/api/settings/reminders` | Reminder timing, types, and channels |
| GET, PUT | `/api/settings/preferences` | Turn achievements on or off |
| GET | `/api/push/status` | Whether push can be used, and the public key |
| POST | `/api/push/subscribe`, `/api/push/unsubscribe`, `/api/push/test` | Manage push for a browser |
| GET | `/api/achievements` | Achievements and points |
| GET | `/api/analytics` | Numbers for the dashboard and Analytics page |
| GET | `/api/reports/scholarships.csv` | Download the CSV report |
| GET, POST, PUT, DELETE | `/api/resources` | Research Hub resources and notes |
| GET | `/api/calendar.ics`, `/api/calendar/feed.ics` | Calendar download and subscription |

## Data and backups

- Everything is stored in `scholarships.db` (SQLite) next to `app.py`. New tables and columns are added automatically when the server starts; nothing is removed.
- Older status labels are converted once: Not Started → Researched, Applied → Submitted, Not Selected → Declined. Before that happens, the app saves a copy named `scholarships.backup-<date>.db`.
- Files attached to checklist items are saved in the `uploads` folder under random names. That folder is in `.gitignore`, so personal documents are never pushed to GitHub.
- This version runs on your own computer for one person. There are no accounts yet, so anyone who can open the app on your computer can see your data.