"""
Community Hero - Hyperlocal Problem Solver
Flask backend

Run with:
    pip install flask
    python app.py

Then open http://127.0.0.1:5000 in your browser.
"""

import random
import time
import uuid
from flask import Flask, render_template, request, jsonify

app = Flask(__name__)

# ---------------------------------------------------------------------------
# In-memory "database". Resets every time the server restarts.
# ---------------------------------------------------------------------------

CATEGORIES = {
    "pothole": {"label": "Pothole", "color": "#E2580C", "bg": "#FCE9DD"},
    "water": {"label": "Water Leak", "color": "#0E6FA8", "bg": "#DCEEF6"},
    "light": {"label": "Streetlight", "color": "#B8860B", "bg": "#FAF1DA"},
    "waste": {"label": "Waste", "color": "#3D7A3D", "bg": "#E3EEDF"},
}

STATUS_FLOW = ["Reported", "Verified", "Assigned", "In Progress", "Resolved"]

issues = [
    {
        "id": "CH-1042", "cat": "pothole", "title": "Deep pothole near bus stop",
        "area": "Model Town, Sector 4", "lat": 30.91, "lng": 75.85,
        "status": "In Progress", "confirms": 23, "reporter": "Aman S.", "days": 4,
        "severity": "High",
        "desc": "Pothole widened after rain, two-wheelers swerving into traffic.",
    },
    {
        "id": "CH-1041", "cat": "water", "title": "Pipeline leak flooding lane",
        "area": "Civil Lines", "lat": 30.905, "lng": 75.86,
        "status": "Verified", "confirms": 17, "reporter": "Riya K.", "days": 2,
        "severity": "High",
        "desc": "Continuous water leakage from underground pipe, road waterlogged.",
    },
    {
        "id": "CH-1039", "cat": "light", "title": "3 streetlights dead on main road",
        "area": "Ferozepur Road", "lat": 30.895, "lng": 75.84,
        "status": "Assigned", "confirms": 31, "reporter": "Gurpreet S.", "days": 6,
        "severity": "Medium",
        "desc": "Stretch of road completely dark at night, safety concern for commuters.",
    },
    {
        "id": "CH-1036", "cat": "waste", "title": "Garbage not collected for a week",
        "area": "Sarabha Nagar", "lat": 30.90, "lng": 75.83,
        "status": "Resolved", "confirms": 12, "reporter": "Simran B.", "days": 9,
        "severity": "Medium",
        "desc": "Overflowing bins attracting strays, foul smell in residential block.",
    },
    {
        "id": "CH-1033", "cat": "pothole", "title": "Cluster of potholes after flyover",
        "area": "Pakhowal Road", "lat": 30.92, "lng": 75.87,
        "status": "Reported", "confirms": 6, "reporter": "Vikram T.", "days": 1,
        "severity": "Medium",
        "desc": "New potholes formed near flyover exit, slowing down traffic.",
    },
]

leaderboard = [
    {"name": "Gurpreet S.", "pts": 1240, "reports": 31, "badge": "Civic Guardian"},
    {"name": "Aman S.", "pts": 980, "reports": 24, "badge": "Road Watcher"},
    {"name": "Riya K.", "pts": 860, "reports": 19, "badge": "Water Warden"},
    {"name": "Simran B.", "pts": 640, "reports": 14, "badge": "Clean Crusader"},
]

# Tracks which issue ids the (single demo) user has already confirmed,
# so the "Confirm" button can't be spammed.
confirmed_ids = set()


def next_issue_id():
    return "CH-" + str(1000 + random.randint(100, 899))


# ---------------------------------------------------------------------------
# Page routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template(
        "index.html",
        categories=CATEGORIES,
        status_flow=STATUS_FLOW,
    )


# ---------------------------------------------------------------------------
# JSON API routes (called by static/js/app.js)
# ---------------------------------------------------------------------------

@app.route("/api/issues")
def api_issues():
    """Return all issues, optionally filtered by category or search text."""
    cat = request.args.get("cat", "all")
    q = request.args.get("q", "").strip().lower()

    result = issues
    if cat != "all":
        result = [i for i in result if i["cat"] == cat]
    if q:
        result = [
            i for i in result
            if q in i["title"].lower() or q in i["area"].lower()
        ]

    # newest-looking first (lowest "days" first), keep stable otherwise
    result = sorted(result, key=lambda i: i["days"])
    return jsonify({
        "issues": result,
        "confirmed_ids": list(confirmed_ids),
    })


@app.route("/api/issues/<issue_id>")
def api_issue_detail(issue_id):
    issue = next((i for i in issues if i["id"] == issue_id), None)
    if not issue:
        return jsonify({"error": "not found"}), 404
    return jsonify({
        "issue": issue,
        "confirmed": issue_id in confirmed_ids,
        "status_flow": STATUS_FLOW,
    })


@app.route("/api/issues", methods=["POST"])
def api_create_issue():
    """Create a new report. Expects JSON: { title, cat }"""
    data = request.get_json(force=True, silent=True) or {}
    title = (data.get("title") or "Untitled civic issue").strip()
    cat = data.get("cat") if data.get("cat") in CATEGORIES else "pothole"

    new_issue = {
        "id": next_issue_id(),
        "cat": cat,
        "title": title,
        "area": "Near your location",
        "lat": 30.90 + random.uniform(-0.02, 0.02),
        "lng": 75.85 + random.uniform(-0.02, 0.02),
        "status": "Reported",
        "confirms": 1,
        "reporter": "You",
        "days": 0,
        "severity": "Medium",
        "desc": "Newly submitted report awaiting community verification.",
    }
    issues.insert(0, new_issue)
    return jsonify({"issue": new_issue}), 201


@app.route("/api/issues/<issue_id>/confirm", methods=["POST"])
def api_confirm_issue(issue_id):
    issue = next((i for i in issues if i["id"] == issue_id), None)
    if not issue:
        return jsonify({"error": "not found"}), 404

    if issue_id not in confirmed_ids:
        confirmed_ids.add(issue_id)
        issue["confirms"] += 1

    return jsonify({"issue": issue, "confirmed": True})


@app.route("/api/ai/categorize", methods=["POST"])
def api_ai_categorize():
    """
    Simulates an AI vision model categorizing an uploaded photo.
    In a real system this would run inference on the image; here we
    fake a short 'thinking' delay and return a plausible result.
    """
    time.sleep(1.1)  # pretend to run inference
    cat = random.choice(list(CATEGORIES.keys()))
    confidence = round(random.uniform(88, 98), 1)
    severity = random.choice(["High", "Medium"])
    return jsonify({
        "cat": cat,
        "label": CATEGORIES[cat]["label"],
        "confidence": confidence,
        "severity": severity,
        "duplicate_found": False,
    })


@app.route("/api/dashboard")
def api_dashboard():
    total = len(issues)
    resolved = len([i for i in issues if i["status"] == "Resolved"])
    avg_days = round(sum(i["days"] for i in issues) / total, 1) if total else 0

    by_cat = []
    for key, meta in CATEGORIES.items():
        count = len([i for i in issues if i["cat"] == key])
        by_cat.append({"key": key, "label": meta["label"], "color": meta["color"], "count": count})

    return jsonify({
        "total": total,
        "resolved": resolved,
        "resolution_rate": round((resolved / total) * 100) if total else 0,
        "avg_days": avg_days,
        "by_cat": by_cat,
        "leaderboard": leaderboard,
    })


if __name__ == "__main__":
    app.run(debug=True, host="127.0.0.1", port=5000)
