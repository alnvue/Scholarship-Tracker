# Scholarship-Tracker

Full-stack scholarship management application built with React, Python (Flask), and SQLite. It tracks scholarship deadlines, requirements, application statuses, and submission dates in one place, and includes a browser extension that clips scholarship details straight from a web page.

## Screenshots

![Light theme](screenshot/light.png)
![Dark theme](screenshot/dark.png)
![Ocean theme](screenshot/ocean.png)
![Forest theme](screenshot/forest.png)

## Features

- Add, edit, and delete scholarships (name, provider, amount, link, description, requirements)
- Application window with open date, deadline, and winner announcement date, plus a live status badge (Opens in X days, Closes in X days, Closed)
- Application status in five stages (Researched, In Progress, Submitted, Awarded, Declined) with an automatic submission date and a status history
- A requirements checklist for every scholarship (personal statement, essays, resume, recommendation letters, transcript, and more) with due dates, notes, file attachments, and a completion percentage
- Follow-up dates and award information (amount awarded, notes)
- Scholarship Database: save listings you find (with their official link and source), mark them researched, and save them to your tracker with a starter checklist. Listings are never marked as checked unless you confirm them on the official page.
- Search and filters on both pages: keywords, sponsor, major, location, education level, GPA, citizenship, award amount and type, deadline, and status, with suggestions, active-filter chips, Clear all, and sorting
- A search box in the top bar that searches My Scholarships and the database at once (press / to jump to it)
- Duplicate protection: the same scholarship from the same sponsor can't be added twice
- Materials Library with a Google Docs-style essay editor (Tiptap) and autosave
- Four themes: Light, Dark, Ocean, Forest
- Browser extension that pulls the name, amount, deadline, and eligibility from the page you are viewing
- Auto-refreshing list and an offline warning when the backend is not running
- Terminal version of the app (`main.py`)

## Tech Stack

- **Frontend:** React (Vite), CSS animations
- **Backend:** Python, Flask, Flask-CORS
- **Database:** SQLite
- **Extension:** JavaScript (Manifest V3)
- **Tools:** Git, GitHub

## How to Run

**1. Backend**

```
pip install flask flask-cors
python app.py
```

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

The clipper guesses fields from the page text, so always check the amount and deadline against the official page before saving.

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

## Data and backups

- Everything is stored in `scholarships.db` (SQLite) next to `app.py`. New tables and columns are added automatically when the server starts; nothing is removed.
- Older status labels are converted once: Not Started → Researched, Applied → Submitted, Not Selected → Declined. Before that happens, the app saves a copy named `scholarships.backup-<date>.db`.
- Files attached to checklist items are saved in the `uploads` folder under random names. That folder is in `.gitignore`, so personal documents are never pushed to GitHub.
- This version runs on your own computer for one person. There are no accounts yet, so anyone who can open the app on your computer can see your data.