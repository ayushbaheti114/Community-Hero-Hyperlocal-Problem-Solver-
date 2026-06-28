# Community Hero — Hyperlocal Problem Solver (Flask App)

A working prototype for civic issue reporting, AI-powered categorization,
community verification, live tracking, and an impact dashboard — built
entirely in Python (Flask) + HTML/CSS/JS.

## Kaise chalayein (How to run)

1. Install Python 3.9+ if you don't already have it.

2. Open a terminal in this folder and install Flask:

   ```
   pip install -r requirements.txt
   ```

3. Run the app:

   ```
   python app.py
   ```

4. Open your browser and go to:

   ```
   http://127.0.0.1:5000
   ```

That's it — the app is now running locally on your machine.

## Project structure

```
community_hero_flask/
├── app.py                  ← Flask backend: routes + API + in-memory data
├── requirements.txt        ← Python dependencies (just Flask)
├── templates/
│   └── index.html          ← Main page template (Jinja2)
└── static/
    ├── css/
    │   └── style.css       ← All styling (civic navy/orange/amber theme)
    └── js/
        └── app.js          ← Frontend logic, calls the Flask API
```

## Features demonstrated

- **Report an issue**: 3-step modal — capture photo (simulated), AI
  categorizes it, confirm & submit.
- **AI categorization**: `/api/ai/categorize` simulates a vision model
  classifying the photo into pothole / water leak / streetlight / waste,
  with a confidence score and severity estimate.
- **Community verification**: citizens can "confirm" a report is real;
  confirmation count goes up and is tracked per-issue.
- **Live feed**: search and filter issues by category.
- **Map view**: lightweight CSS-positioned map showing all reports as
  category-colored pins (no external map API key needed for the demo).
- **Status tracking**: every issue has a 5-stage timeline — Reported →
  Verified → Assigned → In Progress → Resolved.
- **Impact dashboard**: total reports, resolution rate, average response
  time, issue-type breakdown, and a predictive hotspot callout.
- **Gamification**: a leaderboard of top community reporters with points
  and badges.

## Notes for hackathon judges / extending this further

- Data is stored **in-memory** (a Python list in `app.py`) so it resets
  every time the server restarts — perfect for a demo, but you'd swap
  this for a real database (SQLite/Postgres) for production.
- The "AI categorization" endpoint currently picks a random category to
  simulate inference. In a real deployment, swap the logic inside
  `api_ai_categorize()` in `app.py` for an actual call to a vision model
  (e.g., a fine-tuned CNN, or a hosted vision API).
- The map is a simple CSS/SVG-style mock so the demo works with zero
  external dependencies or API keys. For production, swap in
  Leaflet.js + OpenStreetMap, or Google Maps JS API.
