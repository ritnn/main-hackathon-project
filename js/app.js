// ============================================================
// LAPO RESOLVE - STATE ENGINE & UI LOGIC
// ============================================================

// Configuration constants
const ISSUE_COLORS = {
  "Double debit": "var(--red)",
  "Money not received": "var(--amber)",
  "No receipt issued": "var(--leaf)",
  "App froze or crashed": "#3b82f6",
  Other: "#c9c2ab",
};

const ESC_ACTIONS = {
  "Double debit":
    "Recommend: review bill-payment gateway — may be causing systematic double charges.",
  "Money not received":
    "Recommend: check interbank settlement queue for delayed transactions.",
  "No receipt issued":
    "Recommend: check receipt generation service and POS terminal connectivity.",
  "App froze or crashed":
    "Recommend: check app server load and latest release stability.",
  Other: "Recommend: investigate and flag for technical review.",
};

// Status timeline progression (in seconds for demo)
const STATUS_TIMELINE = {
  high: [0, 90, 210, 360], // created → acknowledged → in-progress → resolved (6 min demo)
  mid: [0, 180, 420, 900], // created → acknowledged → in-progress → resolved (15 min demo)
  low: [0, 300, 900, 1800], // created → acknowledged → in-progress → resolved (30 min demo)
};

// Initial tickets data
let tickets = [
  {
    id: "LP-100001",
    issue: "Money not received",
    amount: "₦25,000",
    ref: "TX88291",
    txn: "Transfer to Tunde B.",
    customer: "Adaeze O.",
    location: "Lagos",
    urgency: "high",
    createdAt: Date.now() - 360000,
    resolved: false,
    txnId: "t1",
  },
  {
    id: "LP-100002",
    issue: "Double debit",
    amount: "₦9,900",
    ref: "TX88180",
    txn: "DSTV Subscription",
    customer: "Adaeze O.",
    location: "Lagos",
    urgency: "high",
    createdAt: Date.now() - 480000,
    resolved: false,
    txnId: "t3",
  },
  {
    id: "LP-100003",
    issue: "No receipt issued",
    amount: "₦2,000",
    ref: "TX88204",
    txn: "Airtime — MTN",
    customer: "Folake A.",
    location: "Ibadan",
    urgency: "mid",
    createdAt: Date.now() - 200000,
    resolved: false,
  },
  {
    id: "LP-100004",
    issue: "Double debit",
    amount: "₦5,500",
    ref: "TX88350",
    txn: "Bill payment",
    customer: "Chinedu A.",
    location: "Benin City",
    urgency: "mid",
    createdAt: Date.now() - 120000,
    resolved: false,
  },
  {
    id: "LP-100005",
    issue: "App froze or crashed",
    amount: "₦8,000",
    ref: "TX88112",
    txn: "Transfer",
    customer: "Emeka N.",
    location: "Onitsha",
    urgency: "low",
    createdAt: Date.now() - 240000,
    resolved: false,
  },
];

let resolvedCount = 0;

// Transaction reference data
const TRANSACTIONS = {
  t1: {
    name: "Transfer to Tunde B.",
    amount: "₦25,000",
    ref: "TX88291",
    time: "Today, 11:42 AM",
  },
  t2: {
    name: "Airtime — MTN",
    amount: "₦2,000",
    ref: "TX88204",
    time: "Today, 9:15 AM",
  },
  t3: {
    name: "DSTV Subscription",
    amount: "₦9,900",
    ref: "TX88180",
    time: "Today, 8:01 AM",
  },
  t4: {
    name: "Savings deposit",
    amount: "₦15,000",
    ref: "TX87903",
    time: "Yesterday, 4:03 PM",
  },
};

// Guidance messages by urgency level
const GUIDANCE = {
  low: {
    eta: "Expected response",
    val: "Within 24 hours",
    checklist: [
      "Keep your transaction reference safe",
      "No immediate action needed — we're on it",
      "You'll receive an update by SMS and in-app",
    ],
  },
  mid: {
    eta: "Expected response",
    val: "Within 4–6 hours",
    checklist: [
      "Screenshot this transaction for your records",
      "Your case has been moved up the priority queue",
      "A support agent will reach out shortly",
    ],
  },
  high: {
    eta: "Expected response",
    val: "Within 1 hour — PRIORITY",
    checklist: [
      "Screenshot this transaction immediately",
      "Your case has been escalated to senior review",
      "If no update in 1 hour, visit your nearest LAPO branch with your reference number",
    ],
  },
};

// Current UI state
let currentTxn = null;
let currentIssue = null;
let currentLevel = null;

// ============================================================
// TICKET STATUS LOGIC
// ============================================================

function getTicketStatus(ticket) {
  if (ticket.resolved) return "resolved";
  const elapsed = (Date.now() - ticket.createdAt) / 1000;
  const tl = STATUS_TIMELINE[ticket.urgency];
  if (elapsed >= tl[2]) return "in-progress";
  if (elapsed >= tl[1]) return "acknowledged";
  return "open";
}

function getStatusLabel(status) {
  const map = {
    open: "Open",
    acknowledged: "In Review",
    "in-progress": "In Progress",
    resolved: "Resolved ✓",
  };
  return map[status] || status;
}

function getStatusBadgeClass(status) {
  const map = {
    open: "open",
    acknowledged: "in-review",
    "in-progress": "in-progress",
    resolved: "resolved",
  };
  return map[status] || "open";
}

function getTimelineSteps(ticket) {
  const elapsed = (Date.now() - ticket.createdAt) / 1000;
  const tl = STATUS_TIMELINE[ticket.urgency];
  const urgencyLabels = { high: "1 hour", mid: "4–6 hours", low: "24 hours" };

  const steps = [
    {
      label: "Report Submitted",
      time: new Date(ticket.createdAt).toLocaleTimeString("en-NG", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      state: "done",
    },
    {
      label: "Under Review",
      time:
        elapsed >= tl[1]
          ? new Date(ticket.createdAt + tl[1] * 1000).toLocaleTimeString(
              "en-NG",
              { hour: "2-digit", minute: "2-digit" },
            )
          : `Expected within ${urgencyLabels[ticket.urgency]}`,
      state:
        ticket.resolved || elapsed >= tl[2]
          ? "done"
          : elapsed >= tl[1]
            ? "active"
            : "pending",
    },
    {
      label: "In Progress — Being Resolved",
      time:
        elapsed >= tl[2]
          ? new Date(ticket.createdAt + tl[2] * 1000).toLocaleTimeString(
              "en-NG",
              { hour: "2-digit", minute: "2-digit" },
            )
          : "Pending",
      state: ticket.resolved ? "done" : elapsed >= tl[2] ? "active" : "pending",
    },
    {
      label: "Resolved",
      time: ticket.resolved ? "Completed" : "Pending",
      state: ticket.resolved ? "done" : "pending",
    },
  ];
  return steps;
}

// ============================================================
// TAB NAVIGATION
// ============================================================

function switchTab(tab, el) {
  document
    .querySelectorAll(".nav-tab")
    .forEach((t) => t.classList.remove("active"));
  el.classList.add("active");
  document.getElementById("tab-history").style.display =
    tab === "history" ? "block" : "none";
  document.getElementById("tab-track").style.display =
    tab === "track" ? "block" : "none";
}

// ============================================================
// SHEET MODAL
// ============================================================

function openSheet(txnId) {
  currentTxn = { ...TRANSACTIONS[txnId], txnId };
  document.getElementById("sheetBackdrop").classList.add("active");
  renderStep1();
}

function closeSheet() {
  document.getElementById("sheetBackdrop").classList.remove("active");
}

document.addEventListener("DOMContentLoaded", () => {
  const backdrop = document.getElementById("sheetBackdrop");
  if (backdrop) {
    backdrop.addEventListener("click", (e) => {
      if (e.target.id === "sheetBackdrop") closeSheet();
    });
  }
});

function recapHTML() {
  return `<div class="txn-recap">
    <div class="recap-row"><span>Transaction</span><strong>${currentTxn.name}</strong></div>
    <div class="recap-row"><span>Amount</span><strong>${currentTxn.amount}</strong></div>
    <div class="recap-row"><span>Reference</span><strong>${currentTxn.ref}</strong></div>
    <div class="recap-row"><span>Time</span><strong>${currentTxn.time}</strong></div>
  </div>`;
}

// ============================================================
// SHEET STEP 1: SELECT ISSUE
// ============================================================

function renderStep1() {
  document.getElementById("sheetContent").innerHTML = `
    <div class="sheet-handle"></div>
    <div class="step-pill">● Step 1 of 3 — Select Issue</div>
    <div class="sheet-title">What went wrong?</div>
    <div class="sheet-sub">Select the issue with this transaction, or describe it below.</div>
    ${recapHTML()}
    <div class="option-grid">
      <button class="option-btn" onclick="selectIssue('Money not received')"><span class="emoji">📭</span> Money not received</button>
      <button class="option-btn" onclick="selectIssue('Double debit')"><span class="emoji">⚠️</span> I was charged twice</button>
      <button class="option-btn" onclick="selectIssue('No receipt issued')"><span class="emoji">🧾</span> No receipt / proof issued</button>
      <button class="option-btn" onclick="selectIssue('App froze or crashed')"><span class="emoji">📱</span> App froze mid-transaction</button>
      <button class="option-btn" onclick="selectIssue('Wrong amount')"><span class="emoji">🔢</span> Wrong amount shown</button>
    </div>
    <div class="custom-input-wrap">
      <label>Not listed above? Describe your issue:</label>
      <textarea id="customIssue" placeholder="e.g. Transaction shows successful but money was not credited..."></textarea>
    </div>
    <button class="primary-btn" onclick="proceedFromStep1()">Continue →</button>
    <button class="ghost-btn" onclick="closeSheet()">Cancel</button>`;
}

function selectIssue(issue) {
  currentIssue = issue;
  document
    .querySelectorAll(".option-btn")
    .forEach((b) => b.classList.remove("selected"));
  event.currentTarget.classList.add("selected");
  document.getElementById("customIssue").value = "";
}

function proceedFromStep1() {
  const custom = document.getElementById("customIssue").value.trim();
  if (!currentIssue && !custom) {
    showToast("⚠ Please select or describe your issue", "warn");
    return;
  }
  if (custom) currentIssue = custom;
  renderStep2();
}

// ============================================================
// SHEET STEP 2: SELECT URGENCY
// ============================================================

function renderStep2() {
  document.getElementById("sheetContent").innerHTML = `
    <div class="sheet-handle"></div>
    <div class="step-pill">● Step 2 of 3 — Urgency</div>
    <div class="sheet-title">How urgent is this?</div>
    <div class="sheet-sub">This determines your response timeline and queue priority.</div>
    <div class="option-grid">
      <button class="option-btn" onclick="selectUrgency('low',this)"><span class="emoji">🙂</span><div><strong>Minor</strong><div style="font-size:11.5px;font-weight:400;color:var(--muted)">Not time-sensitive · 24hr response</div></div></button>
      <button class="option-btn" onclick="selectUrgency('mid',this)"><span class="emoji">😕</span><div><strong>Moderate</strong><div style="font-size:11.5px;font-weight:400;color:var(--muted)">Affects business today · 4–6hr response</div></div></button>
      <button class="option-btn" onclick="selectUrgency('high',this)"><span class="emoji">🚨</span><div><strong>Urgent</strong><div style="font-size:11.5px;font-weight:400;color:var(--muted)">Rent, fees, emergency · 1hr response</div></div></button>
    </div>
    <button class="ghost-btn" onclick="renderStep1()">← Back</button>`;
}

function selectUrgency(level, btn) {
  currentLevel = level;
  const g = GUIDANCE[level];
  const ref = "LP-" + Math.floor(100000 + Math.random() * 900000);
  const now = Date.now();

  // Push ticket to live store
  tickets.unshift({
    id: ref,
    issue: currentIssue,
    amount: currentTxn.amount,
    ref: currentTxn.ref,
    txn: currentTxn.name,
    customer: "Adaeze O.",
    location: "Lagos",
    urgency: level,
    createdAt: now,
    resolved: false,
    txnId: currentTxn.txnId,
  });

  // Flag the transaction item
  if (currentTxn.txnId) {
    const txnEl = document.getElementById("txn-" + currentTxn.txnId);
    if (txnEl) {
      txnEl.classList.add("has-issue");
      const right = txnEl.querySelector(".txn-right");
      if (right && !right.querySelector(".txn-issue-flag")) {
        right.insertAdjacentHTML(
          "beforeend",
          `<div class="txn-issue-flag">Reported</div>`,
        );
      }
    }
  }

  updateNotifBell();
  rebuildDashboard();
  currentIssue = null;

  document.getElementById("sheetContent").innerHTML = `
    <div class="sheet-handle"></div>
    <div class="step-pill done">✓ Report Submitted</div>
    <div class="sheet-title">Here's what happens next</div>
    <div class="guidance-box ${level}">
      <div class="guidance-eta">${g.eta}</div>
      <div class="guidance-val">${g.val}</div>
      <ul class="checklist">${g.checklist.map((c) => `<li>${c}</li>`).join("")}</ul>
    </div>
    <div class="ref-box">
      <div class="ref-label">Your LAPO Resolve Tracking Reference</div>
      <div class="ref-code" id="generatedRef">${ref}</div>
      <button class="ref-copy-btn" onclick="copyRef('${ref}')">📋 Copy Reference</button>
    </div>
    <p style="font-size:12px;color:var(--muted);text-align:center;margin-bottom:10px;">Use this reference in the <strong>Track Complaint</strong> tab to follow your ticket's progress</p>
    <button class="primary-btn" onclick="closeSheet(); prefillTrack('${ref}')">Track My Complaint →</button>
    <button class="ghost-btn" onclick="closeSheet()">Close</button>`;
}

function copyRef(ref) {
  navigator.clipboard
    .writeText(ref)
    .then(() => showToast("✓ Reference copied!", "success"))
    .catch(() => {
      document.getElementById("generatedRef").select?.();
      showToast("✓ Reference: " + ref, "success");
    });
}

function prefillTrack(ref) {
  // Switch to track tab
  const trackTabBtn = document.querySelectorAll(".nav-tab")[1];
  switchTab("track", trackTabBtn);
  document.getElementById("trackInput").value = ref;
  setTimeout(() => trackTicket(), 200);
}

// ============================================================
// TRACKING
// ============================================================

function trackTicket() {
  const input = document
    .getElementById("trackInput")
    .value.trim()
    .toUpperCase();
  const resultEl = document.getElementById("trackResult");

  if (!input) {
    showToast("⚠ Please enter a tracking reference", "warn");
    return;
  }

  const ticket = tickets.find(
    (t) =>
      t.id === input || t.id === input.replace("LP", "LP-").replace("--", "-"),
  );

  if (!ticket) {
    resultEl.innerHTML = `<div style="background:var(--red-light);border:1px solid #f0c4bd;border-radius:12px;padding:16px;text-align:center;color:var(--red);font-weight:600;font-size:13px;">❌ No ticket found for <strong>${input}</strong>.<br><span style="font-size:12px;font-weight:400;color:var(--muted)">Check the reference and try again.</span></div>`;
    return;
  }

  const status = getTicketStatus(ticket);
  const steps = getTimelineSteps(ticket);
  const dotClass =
    status === "resolved"
      ? "resolved"
      : status === "in-progress"
        ? "in-progress"
        : "open";

  resultEl.innerHTML = `
    <div class="track-result">
      <div class="track-status-row">
        <div class="track-status-dot ${dotClass}"></div>
        <div>
          <div class="track-status-text">${getStatusLabel(status)}</div>
          <div style="font-size:11.5px;color:var(--muted);">${ticket.issue} — ${ticket.amount}</div>
        </div>
        <div style="margin-left:auto;text-align:right;">
          <div style="font-size:11px;color:var(--muted);">Ref</div>
          <div style="font-size:12px;font-weight:700;">${ticket.id}</div>
        </div>
      </div>
      <div class="track-timeline">
        ${steps
          .map(
            (s, i) => `
          <div class="timeline-step ${s.state}">
            <div class="timeline-dot">${s.state === "done" ? "✓" : s.state === "active" ? "●" : i + 1}</div>
            <div class="timeline-content">
              <div class="timeline-label">${s.label}</div>
              <div class="timeline-time">${s.time}</div>
            </div>
          </div>`,
          )
          .join("")}
      </div>
      <button onclick="trackTicket()" style="width:100%;background:var(--cream);border:1px solid var(--line);color:var(--ink);padding:10px;border-radius:10px;font-size:12.5px;font-weight:600;font-family:inherit;cursor:pointer;margin-top:4px;">🔄 Refresh Status</button>
    </div>`;
}

// ============================================================
// DASHBOARD
// ============================================================

function rebuildDashboard() {
  renderKPIs();
  renderTicketFeed();
  renderBreakdown();
  renderEscalation();
}

function animateCount(id, val) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = parseInt(el.textContent) || 0;
  if (start === val) return;
  const dur = 500;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min((now - t0) / dur, 1);
    el.textContent = Math.round(start + (val - start) * p);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function flashCard(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove("flash");
  void el.offsetWidth;
  el.classList.add("flash");
}

function renderKPIs() {
  const total = tickets.length;
  const high = tickets.filter(
    (t) => t.urgency === "high" && !t.resolved,
  ).length;
  const counts = {};
  tickets.forEach((t) => (counts[t.issue] = (counts[t.issue] || 0) + 1));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

  animateCount("kpiTotal", total);
  animateCount("kpiHigh", high);
  animateCount("kpiResolved", resolvedCount);

  const topEl = document.getElementById("kpiTop");
  if (top && topEl) topEl.textContent = top[0];

  const subEl = document.getElementById("kpiTotalSub");
  if (subEl)
    subEl.textContent =
      total <= 5 ? "Pre-loaded demo data" : `+${total - 5} new from demo`;

  ["kpiCardTotal", "kpiCardHigh", "kpiCardResolved", "kpiCardTop"].forEach(
    flashCard,
  );
}

function renderTicketFeed() {
  const feed = document.getElementById("liveTicketFeed");
  if (!feed) return;

  if (!tickets.length) {
    feed.innerHTML = `<div class="empty-feed"><div class="empty-icon">📭</div>No issues reported yet.</div>`;
    return;
  }

  const order = { high: 0, mid: 1, low: 2 };
  const sorted = [...tickets].sort(
    (a, b) => order[a.urgency] - order[b.urgency],
  );

  feed.innerHTML = sorted
    .map((t) => {
      const status = getTicketStatus(t);
      const badgeClass = getStatusBadgeClass(status);
      const badgeText = getStatusLabel(status);
      const resolveBtn = !t.resolved
        ? `<button class="resolve-btn" onclick="resolveTicket('${t.id}')">✓ Resolve</button>`
        : "";
      const timeAgo = Math.round((Date.now() - t.createdAt) / 60000);
      const timeStr =
        timeAgo < 1
          ? "Just now"
          : timeAgo < 60
            ? `${timeAgo}m ago`
            : `${Math.round(timeAgo / 60)}h ago`;

      return `<div class="ticket-row" id="row-${t.id}">
        <div class="urgency-dot ${t.urgency}"></div>
        <div class="ticket-info">
          <div class="ticket-issue">${t.issue} — ${t.amount}</div>
          <div class="ticket-meta">${t.customer} · ${t.location} · ${timeStr} · ${t.id}</div>
        </div>
        <div class="ticket-actions">
          <span class="ticket-badge ${badgeClass}">${badgeText}</span>
          ${resolveBtn}
        </div>
      </div>`;
    })
    .join("");
}

function resolveTicket(id) {
  const t = tickets.find((t) => t.id === id);
  if (!t || t.resolved) return;
  t.resolved = true;
  resolvedCount++;
  rebuildDashboard();
  updateNotifBell();
  showToast("✓ Ticket " + id + " resolved", "success");
}

function renderBreakdown() {
  const counts = {
    "Double debit": 0,
    "Money not received": 0,
    "No receipt issued": 0,
    "App froze or crashed": 0,
    Other: 0,
  };
  tickets.forEach((t) => {
    if (counts[t.issue] !== undefined) counts[t.issue]++;
    else counts["Other"]++;
  });
  const total = tickets.length || 1;
  Object.keys(counts).forEach((k, i) => {
    const pct = Math.round((counts[k] / total) * 100);
    const pe = document.getElementById("bp" + i);
    const fe = document.getElementById("bf" + i);
    if (pe) pe.textContent = pct + "%";
    if (fe) fe.style.width = pct + "%";
  });
}

function renderEscalation() {
  const feed = document.getElementById("escalationFeed");
  if (!feed) return;
  const counts = {};
  tickets
    .filter((t) => !t.resolved)
    .forEach((t) => (counts[t.issue] = (counts[t.issue] || 0) + 1));
  const alerts = [];
  Object.entries(counts).forEach(([issue, count]) => {
    if (count >= 2)
      alerts.push({
        title: `${count}+ "${issue}" reports — pattern detected`,
        action: ESC_ACTIONS[issue] || "Recommend: investigate immediately.",
      });
  });
  const highOpen = tickets.filter(
    (t) => t.urgency === "high" && !t.resolved,
  ).length;
  if (highOpen >= 2)
    alerts.push({
      title: `${highOpen} high-urgency tickets unresolved`,
      action: "Recommend: route to senior support team — SLA at risk.",
    });

  feed.innerHTML = alerts.length
    ? alerts
        .map(
          (a) =>
            `<div class="esc-item"><div class="esc-title">${a.title}</div><div class="esc-action">${a.action}</div></div>`,
        )
        .join("")
    : `<div class="esc-empty">No active escalations.<br><span>Submit more reports to trigger pattern detection.</span></div>`;
}

// ============================================================
// NOTIFICATION BELL
// ============================================================

function updateNotifBell() {
  const open = tickets.filter((t) => !t.resolved).length;
  const el = document.getElementById("notifCount");
  if (el) {
    el.textContent = open;
    el.classList.remove("ping");
    void el.offsetWidth;
    el.classList.add("ping");
  }
}

// ============================================================
// VIEW TOGGLE
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll(".view-toggle button").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll(".view-toggle button")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document
        .querySelectorAll(".stage")
        .forEach((s) => s.classList.remove("active"));
      document
        .getElementById("stage-" + btn.dataset.view)
        .classList.add("active");
      if (btn.dataset.view === "dashboard") rebuildDashboard();
    });
  });
});

function switchToDashboard() {
  document
    .querySelectorAll(".view-toggle button")
    .forEach((b) => b.classList.remove("active"));
  document.querySelectorAll(".view-toggle button")[1].classList.add("active");
  document
    .querySelectorAll(".stage")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById("stage-dashboard").classList.add("active");
  rebuildDashboard();
}

// ============================================================
// TOAST NOTIFICATIONS
// ============================================================

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = "toast show " + type;
  setTimeout(() => (t.className = "toast"), 3000);
}

// ============================================================
// AUTO REFRESH
// ============================================================

setInterval(() => {
  if (document.getElementById("stage-dashboard").classList.contains("active"))
    rebuildDashboard();
  const trackResult = document.getElementById("trackResult");
  if (trackResult && trackResult.innerHTML) {
    const input = document.getElementById("trackInput").value.trim();
    if (input) trackTicket();
  }
}, 30000);

// ============================================================
// INITIALIZATION
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  rebuildDashboard();
  updateNotifBell();
});
