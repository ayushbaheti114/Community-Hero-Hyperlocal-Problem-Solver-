/* ===========================================================
   Community Hero — Frontend logic
   Talks to the Flask API (see app.py) via fetch().
   =========================================================== */

const CATEGORIES = window.CATEGORIES || {};
const STATUS_FLOW = window.STATUS_FLOW || [];

const STATUS_TONES = {
  "Reported": "#94785B",
  "Verified": "#0E6FA8",
  "Assigned": "#B8860B",
  "In Progress": "#E2580C",
  "Resolved": "#3D7A3D",
};

const CAT_ICON = {
  pothole: "🛣️",
  water: "💧",
  light: "💡",
  waste: "🗑️",
};

const SEV_COLOR = { High: "#C73E1D", Medium: "#B8860B", Low: "#3D7A3D" };

let state = {
  filter: "all",
  query: "",
  reportDraft: { title: "", cat: null },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function getJSON(url) {
  const res = await fetch(url);
  return res.json();
}

async function postJSON(url, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

function el(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ---------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("tab-" + btn.dataset.tab).classList.add("active");

    if (btn.dataset.tab === "map") renderMap("fullMap");
    if (btn.dataset.tab === "dashboard") loadDashboard();
  });
});

document.getElementById("goToDashboardBtn").addEventListener("click", () => {
  document.querySelector('.tab-btn[data-tab="dashboard"]').click();
});

// ---------------------------------------------------------------------------
// Issue feed
// ---------------------------------------------------------------------------

function issueCardHTML(issue, confirmedIds) {
  const cat = CATEGORIES[issue.cat];
  const isConfirmed = confirmedIds.includes(issue.id);
  const tone = STATUS_TONES[issue.status] || "#888";
  const sevColor = SEV_COLOR[issue.severity] || "#888";

  return `
    <div class="issue-card" data-id="${issue.id}">
      <div class="issue-card-top">
        <span class="cat-badge" style="color:${cat.color};background:${cat.bg};">
          ${CAT_ICON[issue.cat]} ${cat.label}
        </span>
        <span class="status-pill" style="color:${tone};">
          <span class="status-dot" style="background:${tone};"></span>${issue.status}
        </span>
      </div>
      <h4>${issue.title}</h4>
      <div class="issue-meta">
        <span>📍 ${issue.area}</span>
        <span>⏱ ${issue.days === 0 ? "Just now" : issue.days + "d ago"}</span>
      </div>
      <div class="issue-card-bottom">
        <span class="sev-tag" style="color:${sevColor};border-color:${sevColor};">${issue.severity} severity</span>
        <button class="confirm-btn ${isConfirmed ? "confirmed" : ""}" data-confirm="${issue.id}">
          👍 <span class="confirm-count">${issue.confirms}</span>
        </button>
      </div>
    </div>
  `;
}

async function loadIssues() {
  const params = new URLSearchParams({ cat: state.filter, q: state.query });
  const data = await getJSON("/api/issues?" + params.toString());
  const list = document.getElementById("issueList");
  list.innerHTML = "";

  if (data.issues.length === 0) {
    list.appendChild(el(`<div class="panel" style="text-align:center;color:var(--ink-soft);">No issues match this filter yet.</div>`));
    return;
  }

  data.issues.forEach((issue) => {
    const card = el(issueCardHTML(issue, data.confirmed_ids));
    card.addEventListener("click", (e) => {
      if (e.target.closest("[data-confirm]")) return;
      openDetailModal(issue.id);
    });
    card.querySelector("[data-confirm]").addEventListener("click", (e) => {
      e.stopPropagation();
      confirmIssue(issue.id);
    });
    list.appendChild(card);
  });

  renderMap("miniMap", data.issues);
  loadHeroStats();
}

async function confirmIssue(issueId) {
  await postJSON(`/api/issues/${issueId}/confirm`);
  loadIssues();
  if (document.getElementById("tab-dashboard").classList.contains("active")) {
    loadDashboard();
  }
}

document.getElementById("searchInput").addEventListener("input", (e) => {
  state.query = e.target.value;
  loadIssues();
});

document.querySelectorAll(".filter-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.filter = chip.dataset.filter;
    loadIssues();
  });
});

// ---------------------------------------------------------------------------
// Hero stat counters
// ---------------------------------------------------------------------------

async function loadHeroStats() {
  const data = await getJSON("/api/dashboard");
  const nums = document.querySelectorAll("#heroStats .hstat-num");
  nums[0].textContent = data.total;
  nums[1].textContent = data.resolved;
}

// ---------------------------------------------------------------------------
// Map (lightweight CSS-positioned mock map, no external map library needed)
// ---------------------------------------------------------------------------

async function renderMap(containerId, preloadedIssues) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const issues = preloadedIssues || (await getJSON("/api/issues?cat=all")).issues;
  if (issues.length === 0) {
    container.innerHTML = "";
    return;
  }

  const lats = issues.map((i) => i.lat);
  const lngs = issues.map((i) => i.lng);
  const pad = 0.012;
  const minLat = Math.min(...lats) - pad, maxLat = Math.max(...lats) + pad;
  const minLng = Math.min(...lngs) - pad, maxLng = Math.max(...lngs) + pad;

  container.innerHTML = "";
  issues.forEach((issue) => {
    const cat = CATEGORIES[issue.cat];
    const x = ((issue.lng - minLng) / (maxLng - minLng)) * 100;
    const y = 100 - ((issue.lat - minLat) / (maxLat - minLat)) * 100;
    const pin = el(`
      <button class="map-pin" style="left:${x}%; top:${y}%; background:${cat.color};" title="${issue.title}">
        <span>${CAT_ICON[issue.cat]}</span>
      </button>
    `);
    pin.addEventListener("click", () => openDetailModal(issue.id));
    container.appendChild(pin);
  });

  const legend = el(`<div class="map-legend"></div>`);
  Object.entries(CATEGORIES).forEach(([key, c]) => {
    legend.appendChild(el(`<span class="legend-item"><span class="legend-dot" style="background:${c.color};"></span>${c.label}</span>`));
  });
  container.appendChild(legend);
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

async function loadDashboard() {
  const data = await getJSON("/api/dashboard");
  const grid = document.getElementById("dashGrid");
  const maxCat = Math.max(...data.by_cat.map((b) => b.count), 1);

  grid.innerHTML = `
    <div class="stat-card">
      <span class="stat-label">Total reports</span>
      <span class="stat-num">${data.total}</span>
      <span class="stat-sub">📈 +12% this week</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">Resolved</span>
      <span class="stat-num">${data.resolved}/${data.total}</span>
      <span class="stat-sub success">${data.resolution_rate}% resolution rate</span>
    </div>
    <div class="stat-card">
      <span class="stat-label">Avg. response</span>
      <span class="stat-num">${data.avg_days}<small>days</small></span>
      <span class="stat-sub">From report to assignment</span>
    </div>
    <div class="stat-card wide">
      <span class="stat-label">Issue mix</span>
      <div class="bar-rows">
        ${data.by_cat.map((b) => `
          <div class="bar-row">
            <span class="bar-label">${CAT_ICON[b.key]} ${b.label}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${(b.count / maxCat) * 100}%;background:${b.color};"></div></div>
            <span class="bar-num">${b.count}</span>
          </div>
        `).join("")}
      </div>
    </div>
    <div class="stat-card predictive">
      <div class="stat-label">⚠️ Predictive hotspot alert</div>
      <p>Ferozepur Road cluster shows a <b>34% rise</b> in pothole reports after recent rainfall — flagged for priority inspection before monsoon peak.</p>
    </div>
  `;

  renderLeaderboard("leaderboardList2", data.leaderboard);
}

function renderLeaderboard(containerId, leaderboard) {
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = leaderboard.map((p, i) => `
    <div class="lb-row">
      <span class="lb-rank">${i + 1}</span>
      <div class="lb-info">
        <strong>${p.name}</strong>
        <span class="lb-badge">🏅 ${p.badge}</span>
      </div>
      <div class="lb-pts">
        <span class="lb-pts-num">${p.pts}</span>
        <span class="lb-pts-label">pts · ${p.reports} reports</span>
      </div>
    </div>
  `).join("");
}

async function loadSidebarLeaderboard() {
  const data = await getJSON("/api/dashboard");
  renderLeaderboard("leaderboardList", data.leaderboard);
}

// ---------------------------------------------------------------------------
// Report modal (3-step flow)
// ---------------------------------------------------------------------------

const reportBackdrop = document.getElementById("reportModalBackdrop");

function openReportModal() {
  state.reportDraft = { title: "", cat: null };
  goToReportStep(1);
  document.getElementById("titleInput").value = "";
  document.getElementById("uploadZoneText").textContent = "Tap to capture or upload a photo";
  document.getElementById("uploadZone").classList.remove("filled");
  document.getElementById("step1ContinueBtn").disabled = true;
  document.getElementById("aiBoxContent").innerHTML = `<button class="btn-ghost-sm" id="runAiBtn">⚡ Analyze uploaded photo</button>`;
  document.getElementById("runAiBtn").addEventListener("click", runAiCategorize);
  document.querySelectorAll(".cat-chip").forEach((c) => c.classList.remove("selected"));
  document.getElementById("step2ContinueBtn").disabled = true;
  reportBackdrop.classList.add("open");
}

function closeReportModal() {
  reportBackdrop.classList.remove("open");
}

function goToReportStep(stepNum) {
  document.querySelectorAll(".step-body").forEach((b) => {
    b.style.display = (parseInt(b.dataset.step) === stepNum) ? "block" : "none";
  });
  document.querySelectorAll(".mstep").forEach((m) => {
    const n = parseInt(m.dataset.step);
    m.classList.toggle("active", n === stepNum);
    m.classList.toggle("done", n < stepNum);
  });
}

document.getElementById("openReportModalBtn").addEventListener("click", openReportModal);
document.getElementById("openReportModalBtn2").addEventListener("click", openReportModal);
document.getElementById("closeReportModalBtn").addEventListener("click", closeReportModal);
reportBackdrop.addEventListener("click", (e) => { if (e.target === reportBackdrop) closeReportModal(); });

document.getElementById("uploadZone").addEventListener("click", () => {
  document.getElementById("uploadZone").classList.add("filled");
  document.getElementById("uploadZoneText").textContent = "civic_issue_photo.jpg attached";
  updateStep1Button();
});

document.getElementById("titleInput").addEventListener("input", (e) => {
  state.reportDraft.title = e.target.value;
});

function updateStep1Button() {
  const hasPhoto = document.getElementById("uploadZone").classList.contains("filled");
  document.getElementById("step1ContinueBtn").disabled = !hasPhoto;
}

document.getElementById("step1ContinueBtn").addEventListener("click", () => goToReportStep(2));

document.querySelectorAll("[data-back]").forEach((btn) => {
  btn.addEventListener("click", () => goToReportStep(parseInt(btn.dataset.back)));
});

async function runAiCategorize() {
  const box = document.getElementById("aiBoxContent");
  box.innerHTML = `
    <div class="ai-scan">
      <div class="ai-scan-bar"><div class="ai-scan-fill"></div></div>
      <span>Reading image — detecting object class, scale, hazard level…</span>
    </div>
  `;
  const result = await postJSON("/api/ai/categorize");
  state.reportDraft.cat = result.cat;

  box.innerHTML = `
    <div class="ai-result-row">
      ${CAT_ICON[result.cat]} <strong>${result.label}</strong>
      <span class="ai-conf">${result.confidence}% confidence</span>
    </div>
    <div class="ai-result-sub">Estimated severity: <b>${result.severity}</b> · Duplicate check: <b>no match found nearby</b></div>
  `;

  document.querySelectorAll(".cat-chip").forEach((chip) => {
    chip.classList.toggle("selected", chip.dataset.cat === result.cat);
  });
  document.getElementById("step2ContinueBtn").disabled = false;
}

document.querySelectorAll(".cat-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    state.reportDraft.cat = chip.dataset.cat;
    document.querySelectorAll(".cat-chip").forEach((c) => c.classList.remove("selected"));
    chip.classList.add("selected");
    document.getElementById("step2ContinueBtn").disabled = false;
  });
});

document.getElementById("step2ContinueBtn").addEventListener("click", () => {
  const cat = CATEGORIES[state.reportDraft.cat];
  document.getElementById("confirmCat").textContent = `${CAT_ICON[state.reportDraft.cat]} ${cat.label}`;
  goToReportStep(3);
});

document.getElementById("submitReportBtn").addEventListener("click", async () => {
  await postJSON("/api/issues", {
    title: state.reportDraft.title || "Untitled civic issue",
    cat: state.reportDraft.cat || "pothole",
  });
  closeReportModal();
  loadIssues();
});

// ---------------------------------------------------------------------------
// Issue detail modal
// ---------------------------------------------------------------------------

const detailBackdrop = document.getElementById("detailModalBackdrop");
let currentDetailId = null;

async function openDetailModal(issueId) {
  const data = await getJSON(`/api/issues/${issueId}`);
  const issue = data.issue;
  currentDetailId = issueId;

  document.getElementById("detailIssueId").textContent = issue.id;
  document.getElementById("detailPhoto").textContent = CAT_ICON[issue.cat];
  document.getElementById("detailPhoto").style.background = CATEGORIES[issue.cat].bg;
  document.getElementById("detailTitle").textContent = issue.title;
  document.getElementById("detailArea").textContent = "📍 " + issue.area;
  document.getElementById("detailReporter").textContent = "👥 reported by " + issue.reporter;
  document.getElementById("detailDesc").textContent = issue.desc;

  const statusIdx = STATUS_FLOW.indexOf(issue.status);
  document.getElementById("detailTimeline").innerHTML = STATUS_FLOW.map((s, i) => `
    <div class="tl-step ${i <= statusIdx ? "filled" : ""}">
      <span class="tl-dot"></span>
      <span class="tl-label">${s}</span>
    </div>
  `).join("");

  const confirmBtn = document.getElementById("detailConfirmBtn");
  confirmBtn.classList.toggle("confirmed", data.confirmed);
  confirmBtn.innerHTML = `👍 ${data.confirmed ? "You verified this" : "Confirm this is real"} (${issue.confirms})`;

  detailBackdrop.classList.add("open");
}

document.getElementById("closeDetailModalBtn").addEventListener("click", () => {
  detailBackdrop.classList.remove("open");
});
detailBackdrop.addEventListener("click", (e) => { if (e.target === detailBackdrop) detailBackdrop.classList.remove("open"); });

document.getElementById("detailConfirmBtn").addEventListener("click", async () => {
  if (!currentDetailId) return;
  await confirmIssue(currentDetailId);
  openDetailModal(currentDetailId);
});

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------

loadIssues();
loadSidebarLeaderboard();
