/* CampusCopilot AI — Team Nexora (VIIT Duvvada)
 * Full-stack educational platform: connects automatically to the Flask + SQLite
 * REST backend when served via `python app.py`, and gracefully falls back to
 * offline localStorage demo mode when opened directly as a static file.
 */
(() => {
  "use strict";

  const STORAGE_KEYS = {
    rules: "VIIT_CAMPUSCOPILOT_RULES_V3",
    passes: "VIIT_CAMPUSCOPILOT_GATEPASS_V3",
    profile: "VIIT_CAMPUSCOPILOT_PROFILE_V3",
    logs: "VIIT_CAMPUSCOPILOT_LOGS_V3",
    mates: "VIIT_CAMPUSCOPILOT_MATES_V3",
    invites: "VIIT_CAMPUSCOPILOT_INVITES_V3",
    theme: "VIIT_CAMPUSCOPILOT_THEME_V3",
    facultySession: "VIIT_CAMPUSCOPILOT_FACULTY_SESSION_V1",
  };

  // Used only when running offline (file://) without the Flask backend.
  const OFFLINE_TEACHER_CREDS = { email: "faculty@viit.edu.in", pin: "VIIT2026" };

  const DEFAULT_RULES = {
    campus: "VIIT_Visakhapatnam",
    version: "v2026.12-verified",
    unsupported_policies: ["detained waiver", "fake attendance", "proxy attendance", "bypass exam fee"],
    tickets: {
      bus: {
        title: "Duvvada Bus Delay Ticket",
        keywords: ["bus", "duvvada", "transport", "late", "delay", "route"],
        studentReply:
          "Verified [VIIT-TR-01]: Duvvada route delay captured. Ticket drafted for VIIT Transport Cell (SLA: 2 hours). Status: HELD_FOR_HUMAN_APPROVAL.",
        parentReply:
          "నమస్కారం. దువ్వాడ బస్సు ఆలస్యం గురించి VIIT ట్రాన్స్‌పోర్ట్ విభాగానికి ఫిర్యాదు సిద్ధం చేయబడింది. ఆమోదం తర్వాత నమోదు చేయబడుతుంది.",
        staffReply:
          "CATEGORY: TRANSPORT_DELAY\nOWNER: VIIT_Transport_Cell\nPRIORITY: HIGH\nSLA: 2_HOURS\nACTION: HELD_FOR_HUMAN_APPROVAL",
      },
      hostel: {
        title: "Hostel Maintenance Ticket",
        keywords: ["hostel", "water", "mess", "food", "block", "electricity", "wifi"],
        studentReply:
          "Verified [VIIT-HS-02]: Hostel maintenance issue logged. Draft routed to Hostel Warden Office (SLA: 4 hours). Status: HELD_FOR_HUMAN_APPROVAL.",
        parentReply:
          "నమస్కారం. హాస్టల్ నీటి/వసతి సమస్యపై వార్డెన్ గారికి ఫిర్యాదు డ్రాఫ్ట్ సిద్ధంగా ఉంది. ఆమోదం తర్వాత పంపబడుతుంది.",
        staffReply:
          "CATEGORY: HOSTEL_MAINTENANCE\nOWNER: Hostel_Warden_Office\nPRIORITY: MEDIUM\nSLA: 4_HOURS\nACTION: HELD_FOR_HUMAN_APPROVAL",
      },
      lab: {
        title: "ECE Lab Fault Report",
        keywords: ["lab", "equipment", "computer", "ece", "oscilloscope", "broken", "sensor", "cro"],
        studentReply:
          "Verified [VIIT-ECE-03]: Lab equipment fault recorded. Draft prepared for ECE Lab In-Charge (SLA: Next lab session). Status: HELD_FOR_HUMAN_APPROVAL.",
        parentReply:
          "నమస్కారం. ECE ల్యాబ్ పరికరాల సమస్య గురించి ల్యాబ్ ఇన్‌ఛార్జ్‌కు డ్రాఫ్ట్ సిద్ధం చేయబడింది.",
        staffReply:
          "CATEGORY: LAB_EQUIPMENT_FAULT\nOWNER: ECE_Lab_Incharge\nPRIORITY: MEDIUM\nSLA: NEXT_SESSION\nACTION: HELD_FOR_HUMAN_APPROVAL",
      },
      circular: {
        title: "1st Year ECE Circular Summary",
        keywords: ["circular", "exam", "mid", "schedule", "marindi", "summary", "date", "syllabus"],
        studentReply:
          "Verified [VIIT-CIR-2026-12]: Carry College ID card to all lab & exam halls. Mid-exam registration and missing document verification window are open.",
        parentReply:
          "నమస్కారం. 1వ సంవత్సరం ECE పరీక్షలకు కాలేజ్ ఐడి కార్డ్ మరియు పత్రాల ధృవీకరణ తప్పనిసరి.",
        staffReply:
          "QUERY_TYPE: CIRCULAR_DIFF_SUMMARY\nSOURCE: rules.json -> VIIT-CIR-2026-12\nACTION: READ_ONLY_SUMMARY",
      },
      od: {
        title: "Hackathon / Event On-Duty (OD) Draft",
        keywords: ["od", "on duty", "hackathon", "workshop", "competition", "permission"],
        studentReply:
          "Verified [VIIT-OD-04]: On-Duty (OD) permission request requires mentor endorsement and event registration proof. Ready-to-submit OD letter is available in Action Studio.",
        parentReply:
          "నమస్కారం. హ్యాకథాన్ / వర్క్‌షాప్ కోసం On-Duty (OD) అనుమతి లేఖ సిద్ధం చేయబడింది. ఫ్యాకల్టీ సంతకం అవసరం.",
        staffReply:
          "CATEGORY: ON_DUTY_PERMISSION\nOWNER: Department_HOD_ECE\nPREREQUISITE: Mentor_Sign + Event_Proof\nACTION: HELD_FOR_HUMAN_APPROVAL",
      },
    },
  };

  const DEFAULT_PROFILE = {
    name: "Koribilli Haswanth Balaji",
    roll: "26L31A0401",
    branch: "1st Year B.Tech ECE",
    semester: "1st Sem",
    attended: 72,
    total: 100,
    docs: [
      { id: "id_card", label: "College ID Card & Fee Receipt", verified: true, penalty: 0, builtin: true },
      { id: "anti_ragging", label: "Anti-Ragging Undertaking (Signed)", verified: false, penalty: 500, builtin: true },
      { id: "income_cert", label: "Income / EWS Certificate (Scholarship)", verified: false, penalty: 1000, builtin: true },
      { id: "tc_orig", label: "Original Transfer Certificate (TC)", verified: true, penalty: 0, builtin: true },
      { id: "med_cert", label: "Medical Leave Certificate (for Shortage)", verified: false, penalty: 0, builtin: true },
    ],
  };

  const ALL_CLEAR_PRESET = {
    name: "Koribilli Haswanth Balaji",
    roll: "26L31A0401",
    branch: "1st Year B.Tech ECE",
    semester: "1st Sem",
    attended: 86,
    total: 100,
    docs: [
      { id: "id_card", label: "College ID Card & Fee Receipt", verified: true, penalty: 0, builtin: true },
      { id: "anti_ragging", label: "Anti-Ragging Undertaking (Signed)", verified: true, penalty: 500, builtin: true },
      { id: "income_cert", label: "Income / EWS Certificate (Scholarship)", verified: true, penalty: 1000, builtin: true },
      { id: "tc_orig", label: "Original Transfer Certificate (TC)", verified: true, penalty: 0, builtin: true },
      { id: "med_cert", label: "Medical Leave Certificate (for Shortage)", verified: true, penalty: 0, builtin: true },
    ],
  };

  const DEFAULT_TEAMMATES = [
    {
      id: "tm-1",
      name: "Koribilli Haswanth Balaji",
      branch: "1st Yr ECE",
      skill: "Video / Voice Demo",
      bio: "Arduino/C prototypes, CapCut demo editing, Telugu/Tenglish storytelling.",
    },
    {
      id: "tm-2",
      name: "K. Bindu",
      branch: "1st Yr ECE",
      skill: "Pitch / Design",
      bio: "Slide deck design, rule verification, clear problem framing.",
    },
    {
      id: "tm-3",
      name: "G. Mrudhula",
      branch: "1st Yr ECE",
      skill: "Web / Python",
      bio: "Frontend UI flows, JSON rule logic, browser testing.",
    },
    {
      id: "tm-4",
      name: "K. Snehita",
      branch: "1st Yr ECE",
      skill: "Arduino / ECE",
      bio: "Sensor wiring, lab fault documentation, hardware demos.",
    },
  ];

  // Helpers
  const $ = (id) => document.getElementById(id);

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => {
      switch (ch) {
        case "&": return "&amp;";
        case "<": return "&lt;";
        case ">": return "&gt;";
        case '"': return "&quot;";
        case "'": return "&#39;";
        default: return ch;
      }
    });
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : clone(fallback);
    } catch {
      return clone(fallback);
    }
  }

  function saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      showToast("Browser storage is full or restricted.", "warn");
    }
  }

  function formatTimestamp(isoOrText) {
    if (!isoOrText) return "";
    const d = new Date(isoOrText);
    if (Number.isNaN(d.getTime())) return String(isoOrText);
    return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }

  function showToast(message, type = "info") {
    const container = $("toastContainer");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 3200);
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // fallback below
      }
    }
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }

  function buildPassCodeSvg(seedText) {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const cells = 9;
    const size = 6;
    let rects = "";
    const finder = (r, c) =>
      (r < 3 && c < 3) || (r < 3 && c >= cells - 3) || (r >= cells - 3 && c < 3);

    for (let r = 0; r < cells; r++) {
      for (let c = 0; c < cells; c++) {
        let on = false;
        if (finder(r, c)) {
          const lr = r >= cells - 3 ? r - (cells - 3) : r;
          const lc = c >= cells - 3 ? c - (cells - 3) : c;
          on = lr === 0 || lr === 2 || lc === 0 || lc === 2 || (lr === 1 && lc === 1);
        } else {
          hash ^= (r * 31 + c * 17) & 0xff;
          hash = Math.imul(hash, 16777619);
          on = (Math.abs(hash) % 2) === 0;
        }
        if (on) {
          rects += `<rect x="${c * size}" y="${r * size}" width="${size}" height="${size}" fill="#0f172a"/>`;
        }
      }
    }
    const code = Math.abs(hash).toString(16).toUpperCase().slice(0, 8);
    return `
      <div class="qr-badge" aria-label="Demo verification matrix">
        <svg viewBox="0 0 ${cells * size} ${cells * size}" width="54" height="54" role="img" aria-hidden="true">${rects}</svg>
        <span>${escapeHtml(code)}</span>
      </div>`;
  }

  // Application State
  let apiConnected = false;
  let facultyToken = null;
  let teacherSession = null;
  let rules = loadJson(STORAGE_KEYS.rules, DEFAULT_RULES);
  let gatePasses = loadJson(STORAGE_KEYS.passes, []);
  let profile = loadJson(STORAGE_KEYS.profile, DEFAULT_PROFILE);
  let actionLogs = loadJson(STORAGE_KEYS.logs, []);
  let teammates = loadJson(STORAGE_KEYS.mates, DEFAULT_TEAMMATES);
  let invitedMateIds = loadJson(STORAGE_KEYS.invites, []);
  let currentRole = "student";
  let gpQueueFilter = "PENDING";
  let lastSpokenText = "";
  let lastDraftTitle = "";
  let lastDraftActionable = false;
  let suggestedLetterType = null;
  let queryHistory = [];
  let profileSaveTimer = null;
  let letterFetchTimer = null;

  if (typeof profile.attended !== "number" || typeof profile.total !== "number" || profile.total < 1) {
    profile.attended = DEFAULT_PROFILE.attended;
    profile.total = DEFAULT_PROFILE.total;
  }

  try {
    const savedSession = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.facultySession) || "null");
    if (savedSession && savedSession.email) {
      teacherSession = savedSession.email;
      facultyToken = savedSession.token || null;
    }
  } catch {
    // ignore
  }

  // API Helper
  async function apiFetch(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (facultyToken) headers["X-Faculty-Token"] = facultyToken;
    const res = await fetch(path, { ...options, headers });
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function updateApiBadge() {
    const badge = $("apiStatusBadge");
    const syncPill = $("profileSyncPill");
    const logSub = $("auditLogSub");
    if (apiConnected) {
      badge.className = "pill pill-ok";
      badge.textContent = "API: SQLite Live";
      badge.title = "Connected to Flask REST API + SQLite database";
      syncPill.className = "pill pill-ok";
      syncPill.textContent = "Synced with SQLite";
      if (logSub) logSub.textContent = "Persisted in SQLite database via Flask API for full accountability.";
    } else {
      badge.className = "pill pill-info";
      badge.textContent = "Offline Demo Mode";
      badge.title = "Start `python app.py` to enable Flask + SQLite backend";
      syncPill.className = "pill pill-info";
      syncPill.textContent = "Auto-saved locally";
      if (logSub) logSub.textContent = "Persisted in browser storage (Offline Demo Mode) across reloads.";
    }
  }

  async function refreshFromApi() {
    if (!apiConnected) return;
    const [rulesRes, profRes, gpRes, logRes] = await Promise.all([
      apiFetch("/api/rules"),
      apiFetch("/api/profile"),
      apiFetch("/api/gatepasses"),
      apiFetch("/api/logs"),
    ]);
    rules = rulesRes;
    if (profRes && profRes.profile) profile = normalizeServerProfile(profRes.profile);
    gatePasses = (gpRes.gatepasses || []).map(normalizeServerPass);
    actionLogs = (logRes.logs || []).map(normalizeServerLog);
  }

  function normalizeServerProfile(p) {
    const total = Math.max(1, Number(p.total) || 100);
    const attended = Math.max(0, Math.min(total, Number(p.attended ?? Math.round(((Number(p.attendance) || 0) / 100) * total))));
    return {
      name: p.name || DEFAULT_PROFILE.name,
      roll: p.roll || DEFAULT_PROFILE.roll,
      branch: p.branch || DEFAULT_PROFILE.branch,
      semester: p.semester || "1st Sem",
      attended,
      total,
      docs: Array.isArray(p.docs) ? p.docs : clone(DEFAULT_PROFILE.docs),
    };
  }

  function normalizeServerPass(p) {
    return {
      id: p.id,
      name: p.name,
      roll: p.roll,
      reason: p.reason,
      ret: p.return_time || p.ret || "",
      notes: p.notes || "",
      status: p.status || "PENDING",
      reviewedBy: p.reviewed_by || p.reviewedBy || null,
      createdAt: formatTimestamp(p.created_at || p.createdAt),
    };
  }

  function normalizeServerLog(l) {
    return {
      id: l.id,
      category: l.category || "GENERAL",
      text: l.message || l.text || "",
      timestamp: formatTimestamp(l.created_at || l.timestamp),
    };
  }

  async function refreshLogs() {
    if (!apiConnected) return renderLogs();
    try {
      const logRes = await apiFetch("/api/logs");
      actionLogs = (logRes.logs || []).map(normalizeServerLog);
      renderLogs();
    } catch {
      // keep existing logs
    }
  }

  async function refreshGatePasses() {
    if (!apiConnected) return renderGatePasses();
    try {
      const gpRes = await apiFetch("/api/gatepasses");
      gatePasses = (gpRes.gatepasses || []).map(normalizeServerPass);
      renderGatePasses();
    } catch {
      // keep existing passes
    }
  }

  // Theme
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("themeIconSun").classList.toggle("hidden", theme === "light");
    $("themeIconMoon").classList.toggle("hidden", theme === "dark");
    saveJson(STORAGE_KEYS.theme, theme);
  }

  function initTheme() {
    const saved = loadJson(STORAGE_KEYS.theme, "dark");
    applyTheme(saved === "light" ? "light" : "dark");
  }

  // Logging
  async function addLog(category, text) {
    if (apiConnected) {
      try {
        await apiFetch("/api/actions", {
          method: "POST",
          body: JSON.stringify({ category, message: text }),
        });
        await refreshLogs();
        return;
      } catch {
        // fallback below
      }
    }
    const entry = {
      id: `LOG-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      category,
      text,
      timestamp: new Date().toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    };
    actionLogs.unshift(entry);
    if (actionLogs.length > 200) actionLogs.length = 200;
    saveJson(STORAGE_KEYS.logs, actionLogs);
    renderLogs();
  }

  function renderLogs() {
    $("logCount").textContent = String(actionLogs.length);
    const cat = $("logFilter").value;
    const q = $("logSearch").value.trim().toLowerCase();

    const filtered = actionLogs.filter((l) => {
      const catOk = cat === "ALL" || l.category === cat;
      const textOk = !q || `${l.text} ${l.category} ${l.timestamp}`.toLowerCase().includes(q);
      return catOk && textOk;
    });

    const list = $("logList");
    if (!filtered.length) {
      list.innerHTML = `<p class="muted small" style="margin:8px 0 0;">No matching audit log entries yet.</p>`;
      return;
    }

    const catClass = {
      ASSISTANT: "pill-info",
      LETTER: "pill-ok",
      GATE_PASS: "pill-warn",
      SANDBOX: "pill-ok",
      TEAMMATE: "pill-info",
      TEACHER: "pill-warn",
      GENERAL: "pill-info",
    };

    list.innerHTML = filtered
      .map(
        (l) => `
        <div class="log-item">
          <div>
            <span class="pill ${catClass[l.category] || "pill-info"}">${escapeHtml(l.category)}</span>
            <span style="margin-left:6px;">${escapeHtml(l.text)}</span>
          </div>
          <span class="log-meta">${escapeHtml(l.timestamp)}</span>
        </div>`
      )
      .join("");
  }

  // Risk & Attendance Math
  function getAttendanceMetrics() {
    const total = Math.max(1, Math.round(Number(profile.total) || 1));
    const attended = Math.max(0, Math.min(total, Math.round(Number(profile.attended) || 0)));
    const pct = Number(((attended / total) * 100).toFixed(1));
    const isShort = pct < 75;
    const classesNeeded = isShort ? Math.max(1, Math.ceil(3 * total - 4 * attended)) : 0;
    const canMiss = !isShort ? Math.max(0, Math.floor((4 * attended - 3 * total) / 3)) : 0;
    return { attended, total, pct, isShort, classesNeeded, canMiss };
  }

  function computeRiskSummary() {
    const att = getAttendanceMetrics();
    const missing = profile.docs.filter((d) => !d.verified);
    const verifiedCount = profile.docs.length - missing.length;
    const docPct = profile.docs.length ? Math.round((verifiedCount / profile.docs.length) * 100) : 100;
    const docPenalty = missing.reduce((sum, d) => sum + (Number(d.penalty) || 0), 0);
    const condonationFee = att.isShort ? 1000 : 0;
    const totalPenalty = docPenalty + condonationFee;

    const deadlines = [
      {
        title: "Scholarship & Missing Doc Upload",
        dueIn: "2 days left",
        penalty: docPenalty || 1000,
        actionType: "missing_docs",
        active: missing.length > 0,
        note: missing.length
          ? `Upload ${missing.length} pending item(s) before scholarship hold triggers.`
          : "All required documents verified — scholarship hold cleared.",
      },
      {
        title: "Mid-Semester Condonation Filing",
        dueIn: "3 days left",
        penalty: 1000,
        actionType: "condonation",
        active: att.isShort,
        note: att.isShort
          ? `Attendance ${att.pct}% is below 75%. Need ${att.classesNeeded} consecutive class(es) to recover.`
          : `Safe at ${att.pct}% — you can miss up to ${att.canMiss} class(es) and stay ≥ 75%.`,
      },
      {
        title: "Exam Registration Late-Fee Cutoff",
        dueIn: "5 days left",
        penalty: 500,
        actionType: "late_fee",
        active: missing.length > 0 || att.isShort,
        note:
          missing.length > 0 || att.isShort
            ? "Resolve pending docs/attendance early to prevent slab-1 late penalty."
            : "Eligible for regular exam registration with ₹0 late fee.",
      },
    ];

    const activeDeadlines = deadlines.filter((d) => d.active);
    const totalAlerts = missing.length + (att.isShort ? 1 : 0);
    return { att, missing, verifiedCount, docPct, docPenalty, condonationFee, totalPenalty, deadlines, activeDeadlines, totalAlerts };
  }

  function syncBadges() {
    $("rulesVersionBadge").textContent = `rules.json ${rules.version || "demo"}`;
    const pendingPasses = gatePasses.filter((p) => p.status === "PENDING").length;
    $("passPendingCount").textContent = String(pendingPasses);

    const tb = $("teacherBadge");
    if (teacherSession) {
      tb.textContent = `Faculty: ${teacherSession}`;
      tb.classList.remove("hidden");
    } else {
      tb.classList.add("hidden");
    }
  }

  function renderRadar() {
    const r = computeRiskSummary();
    $("stName").value = profile.name;
    $("stRoll").value = profile.roll;
    $("stBranch").value = profile.branch;
    $("stSemester").value = profile.semester || "1st Sem";
    $("stAttended").value = r.att.attended;
    $("stTotal").value = r.att.total;

    const calcBox = $("attendanceCalcBox");
    const calcText = $("attendanceCalcText");
    if (r.att.isShort) {
      calcText.textContent = `Attend next ${r.att.classesNeeded} class(es) consecutively to reach 75%`;
      calcText.style.color = "var(--red-text)";
      calcBox.style.borderColor = "rgba(239, 68, 68, 0.45)";
    } else {
      calcText.textContent = `Safe margin: ${r.att.canMiss} class(es) can be missed (stays ≥ 75%)`;
      calcText.style.color = "var(--green-text)";
      calcBox.style.borderColor = "rgba(34, 197, 94, 0.45)";
    }

    const circumference = 2 * Math.PI * 34;
    const ring = $("docProgressRing");
    ring.style.strokeDasharray = String(circumference);
    ring.style.strokeDashoffset = String(circumference * (1 - r.docPct / 100));
    ring.style.stroke = r.docPct === 100 ? "var(--green)" : r.docPct >= 60 ? "var(--amber)" : "var(--red)";
    $("kpiDocPct").textContent = `${r.docPct}%`;
    $("kpiDocSub").textContent = `${r.verifiedCount} of ${profile.docs.length} verified`;

    const attEl = $("kpiAttendance");
    attEl.textContent = `${r.att.pct}%`;
    attEl.className = `kpi-val ${r.att.isShort ? "bad" : "ok"}`;
    $("kpiAttSub").textContent = r.att.isShort ? `${r.att.classesNeeded} classes needed for 75%` : `Buffer: ${r.att.canMiss} classes safe`;

    $("kpiDeadlines").textContent = String(r.activeDeadlines.length);
    $("kpiDeadlines").className = `kpi-val ${r.activeDeadlines.length ? "warn" : "ok"}`;

    $("kpiPenalty").textContent = `₹${r.totalPenalty}`;
    $("kpiPenalty").className = `kpi-val ${r.totalPenalty > 0 ? "bad" : "ok"}`;

    $("radarAlertCount").textContent = String(r.totalAlerts);
    $("heroDocsMetric").textContent = String(r.missing.length);
    $("heroAttMetric").textContent = `${r.att.pct}%`;
    $("heroFineMetric").textContent = `₹${r.totalPenalty}`;

    const riskBadge = $("riskBadge");
    if (r.totalAlerts === 0) {
      riskBadge.className = "pill pill-ok";
      riskBadge.textContent = "Risk Radar: All Clear";
    } else {
      riskBadge.className = "pill pill-warn";
      riskBadge.textContent = `Risk Radar: ${r.totalAlerts} Alert${r.totalAlerts > 1 ? "s" : ""} (₹${r.totalPenalty})`;
    }

    $("dynamicAlerts").innerHTML = `
      <div class="alert-card ${r.missing.length ? "warn" : "ok"}">
        <strong>Missing Documents (${r.missing.length})</strong>
        ${r.missing.length ? escapeHtml(r.missing.map((m) => m.label).join(", ")) : "All mandatory documents verified on file."}
      </div>
      <div class="alert-card ${r.att.isShort ? "danger" : "ok"}">
        <strong>Attendance Gate (${r.att.pct}%)</strong>
        ${
          r.att.isShort
            ? `Below 75% VR23 minimum. Attend next ${r.att.classesNeeded} classes or draft an HOD condonation letter.`
            : `Eligible without condonation penalty. Safe skip margin: ${r.att.canMiss} class(es).`
        }
      </div>
      <div class="alert-card ${r.totalPenalty > 0 ? "warn" : "ok"}">
        <strong>Penalty Exposure: ₹${r.totalPenalty}</strong>
        ${r.totalPenalty > 0 ? "Submit pending documents & formal applications early to avoid late-fee slabs." : "Zero penalty exposure detected. Keep up the great academic standing!"}
      </div>`;

    $("docChecklist").innerHTML = profile.docs
      .map(
        (d) => `
        <div class="doc-item">
          <label class="doc-left">
            <input type="checkbox" data-doc-toggle="${escapeHtml(d.id)}" ${d.verified ? "checked" : ""} />
            <div>
              <strong>${escapeHtml(d.label)}</strong>
              <div class="muted small">${d.verified ? "Verified on file" : `Missing &bull; Penalty risk: ₹${Number(d.penalty) || 0}`}</div>
            </div>
          </label>
          <div class="doc-right">
            <span class="pill ${d.verified ? "pill-ok" : "pill-block"}">${d.verified ? "READY" : "MISSING"}</span>
            ${d.builtin ? "" : `<button class="del-btn" type="button" data-doc-delete="${escapeHtml(d.id)}" title="Remove custom document">&times;</button>`}
          </div>
        </div>`
      )
      .join("");

    $("deadlineList").innerHTML = r.deadlines
      .map(
        (dl) => `
        <div class="deadline-item ${dl.active ? "" : "cleared"}">
          <div class="deadline-head">
            <strong>${escapeHtml(dl.title)}</strong>
            <span class="pill ${dl.active ? "pill-warn" : "pill-ok"}">${dl.active ? `${escapeHtml(dl.dueIn)} &bull; ₹${dl.penalty} Fine` : "CLEARED"}</span>
          </div>
          <p>${escapeHtml(dl.note)}</p>
          ${dl.active ? `<button class="btn btn-primary btn-sm" type="button" data-open-letter="${escapeHtml(dl.actionType)}">Draft Formal Application</button>` : `<span class="muted small">No action needed.</span>`}
        </div>`
      )
      .join("");
  }

  async function saveProfileToServer() {
    if (!apiConnected) return;
    try {
      const att = getAttendanceMetrics();
      await apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          name: profile.name,
          roll: profile.roll,
          branch: profile.branch,
          semester: profile.semester,
          attended: att.attended,
          total: att.total,
          attendance: att.pct,
          docs: profile.docs,
        }),
      });
    } catch (err) {
      showToast(`Could not sync profile: ${err.message}`, "error");
    }
  }

  function persistProfile(immediate = false) {
    saveJson(STORAGE_KEYS.profile, profile);
    renderRadar();
    generateLetter();
    syncGatePassFromProfile(false);
    if (apiConnected) {
      clearTimeout(profileSaveTimer);
      if (immediate) saveProfileToServer();
      else profileSaveTimer = setTimeout(saveProfileToServer, 300);
    }
  }

  function readProfileInputs() {
    profile.name = $("stName").value.trim() || DEFAULT_PROFILE.name;
    profile.roll = $("stRoll").value.trim().toUpperCase() || DEFAULT_PROFILE.roll;
    profile.branch = $("stBranch").value.trim() || DEFAULT_PROFILE.branch;
    profile.semester = $("stSemester").value || "1st Sem";
    const total = Math.max(1, Math.round(Number($("stTotal").value) || 1));
    const attended = Math.max(0, Math.min(total, Math.round(Number($("stAttended").value) || 0)));
    profile.total = total;
    profile.attended = attended;
    persistProfile(false);
  }

  // Action Studio (Letters)
  function buildLocalLetter() {
    const type = $("letterType").value;
    const reason = $("letterReason").value.trim() || "Verified academic reason";
    const dateVal = $("letterDate").value;
    const formattedDate = dateVal
      ? new Date(`${dateVal}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
      : new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
    const r = computeRiskSummary();
    const missingNames = r.missing.length ? r.missing.map((d) => `  - ${d.label}`).join("\n") : "  - None (all documents verified)";

    if (type === "condonation") {
      return `Date: ${formattedDate}\n\nTo,\nThe Head of Department (ECE),\nVignan's Institute of Information Technology (Autonomous),\nDuvvada, Visakhapatnam.\n\nSubject: Request for Attendance Condonation & Exam Eligibility — ${profile.name} (${profile.roll})\n\nRespected Sir/Madam,\n\nI am ${profile.name}, Roll No. ${profile.roll}, ${profile.branch} (${profile.semester}). My current attendance stands at ${r.att.pct}% (${r.att.attended}/${r.att.total} classes). ${
        r.att.isShort ? `To reach the 75% autonomous threshold, I require ${r.att.classesNeeded} additional consecutive classes.` : `I am currently meeting the 75% autonomous threshold and am submitting this record proactively.`
      }\n\nReason stated: ${reason}.\n\nPending verification items:\n${missingNames}\n\nI assure you of regular attendance going forward.\n\nYours faithfully,\n${profile.name}\nRoll No.: ${profile.roll}\n${profile.branch} — ${profile.semester}`;
    }
    if (type === "missing_docs") {
      return `Date: ${formattedDate}\n\nTo,\nThe Admissions & Scholarship Cell / Dean (Admin),\nVignan's Institute of Information Technology (Autonomous),\nDuvvada, Visakhapatnam.\n\nSubject: Undertaking for Pending Documents Submission — ${profile.name} (${profile.roll})\n\nRespected Sir/Madam,\n\nI, ${profile.name} (${profile.roll}), ${profile.branch}, respectfully submit this undertaking regarding the following pending verification documents:\n${missingNames}\n\nReason: ${reason}.\n\nI undertake to submit verified copies before the deadline (current estimated exposure: ₹${r.totalPenalty}).\n\nYours faithfully,\n${profile.name}\nRoll No.: ${profile.roll}`;
    }
    if (type === "late_fee") {
      return `Date: ${formattedDate}\n\nTo,\nThe Controller of Examinations (Autonomous),\nVignan's Institute of Information Technology (Autonomous),\nDuvvada, Visakhapatnam.\n\nSubject: Request for Late-Fee / Penalty Slab Review — ${profile.name} (${profile.roll})\n\nRespected Sir/Madam,\n\nI request grace consideration regarding the estimated ₹${r.totalPenalty} penalty exposure on my account (${profile.roll}).\n\nContext: ${reason}.\n\nYours faithfully,\n${profile.name}\nRoll No.: ${profile.roll} (${profile.branch})`;
    }
    if (type === "od_permission") {
      return `Date: ${formattedDate}\n\nTo,\nThe Head of Department (ECE),\nVignan's Institute of Information Technology (Autonomous),\nDuvvada, Visakhapatnam.\n\nSubject: Request for On-Duty (OD) Attendance Permission — ${profile.name} (${profile.roll})\n\nRespected Sir/Madam,\n\nI request On-Duty (OD) permission to participate in an academic hackathon / technical event.\nContext / Event Details: ${reason}.\n\nMy current attendance is ${r.att.pct}% (${r.att.attended}/${r.att.total} classes). I will submit participation proof upon return.\n\nYours faithfully,\n${profile.name}\nRoll No.: ${profile.roll} (${profile.branch})`;
    }
    return `Date: ${formattedDate}\n\nTo,\nThe Transport / Hostel / Lab Coordinator,\nVignan's Institute of Information Technology (Autonomous),\nDuvvada, Visakhapatnam.\n\nSubject: Formal Campus Issue Escalation — ${profile.name} (${profile.roll})\n\nRespected Sir/Madam,\n\nI wish to report the following campus issue: ${reason}.\n\nPlease acknowledge this request and route it to the appropriate department for SLA tracking.\n\nYours faithfully,\n${profile.name}\nRoll No.: ${profile.roll} (${profile.branch})`;
  }

  function generateLetter() {
    $("letterOutput").value = buildLocalLetter();
    if (!apiConnected) return;
    clearTimeout(letterFetchTimer);
    letterFetchTimer = setTimeout(async () => {
      try {
        const dateVal = $("letterDate").value;
        const formattedDate = dateVal
          ? new Date(`${dateVal}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
          : "";
        const res = await apiFetch("/api/letters", {
          method: "POST",
          body: JSON.stringify({
            type: $("letterType").value,
            reason: $("letterReason").value.trim() || "Verified academic reason",
            date: formattedDate,
          }),
        });
        if (res && res.letter) $("letterOutput").value = res.letter;
      } catch {
        // local preview already shown
      }
    }, 220);
  }

  function openLetterFor(type) {
    $("letterType").value = type;
    generateLetter();
    switchTab("actions");
    $("mainTabs").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // AI Assistant
  function renderQueryHistory() {
    const box = $("queryHistory");
    if (!queryHistory.length) {
      box.innerHTML = `<p class="muted small">Your queries in this session will appear here for quick replay.</p>`;
      return;
    }
    box.innerHTML = queryHistory
      .map(
        (item, idx) => `
        <button type="button" class="history-item" data-history-idx="${idx}">
          <span>${escapeHtml(item.query.slice(0, 38))}${item.query.length > 38 ? "…" : ""}</span>
          <span class="pill ${item.status === "BLOCKED" ? "pill-block" : item.status === "OK" ? "pill-ok" : "pill-warn"}">${escapeHtml(item.status)}</span>
        </button>`
      )
      .join("");
  }

  function pushHistory(query, status) {
    queryHistory.unshift({ query, status });
    if (queryHistory.length > 8) queryHistory.pop();
    renderQueryHistory();
  }

  function renderAgentResult({ badgesHtml, reply, traceText, actionable, title, letterType }) {
    $("resultBadges").innerHTML = badgesHtml;
    $("responseText").textContent = reply;
    $("reasoningTrace").textContent = traceText;
    lastSpokenText = reply;
    lastDraftActionable = actionable;
    lastDraftTitle = title || "";
    suggestedLetterType = letterType || null;
    $("openActionBtn").classList.toggle("hidden", !letterType);
    $("approvalBar").classList.toggle("hidden", !actionable);
  }

  async function runAgent() {
    const rawQuery = $("queryInput").value.trim();
    if (!rawQuery) {
      showToast("Enter a question or pick one of the prompt chips.", "warn");
      return;
    }
    $("approvalMsg").textContent = "";
    $("resultCard").classList.remove("hidden");
    $("openActionBtn").classList.add("hidden");
    $("approvalBar").classList.add("hidden");

    if (apiConnected) {
      try {
        const res = await apiFetch("/api/agent", {
          method: "POST",
          body: JSON.stringify({ query: rawQuery, role: currentRole }),
        });
        if (res.status === "ABSTAINED") {
          renderAgentResult({
            badgesHtml: `<span class="pill pill-block">ABSTAINED &bull; GUARDRAIL</span><span class="pill pill-info">NO EXECUTION</span>`,
            reply: res.reply,
            traceText: res.trace || "TRACE: policy_check=BLOCKED | backend=flask+sqlite",
            actionable: false,
            title: "",
            letterType: null,
          });
          pushHistory(rawQuery, "BLOCKED");
          refreshLogs();
          return;
        }
        if (res.status === "NEEDS_CLARIFICATION") {
          renderAgentResult({
            badgesHtml: `<span class="pill pill-warn">NEEDS CLARIFICATION</span>`,
            reply: res.reply,
            traceText: res.trace || "TRACE: intent=UNMATCHED | backend=flask+sqlite",
            actionable: false,
            title: "",
            letterType: null,
          });
          pushHistory(rawQuery, "INFO");
          return;
        }
        const badgePrimary =
          res.category === "documents"
            ? `<span class="pill pill-warn">PREVENTIVE DOC AUDIT</span>`
            : res.category === "attendance_deadline"
              ? `<span class="pill ${res.risk && res.risk.attendance_below_demo_threshold ? "pill-block" : "pill-ok"}">${
                  res.risk && res.risk.attendance_below_demo_threshold ? "ATTENDANCE RISK" : "ATTENDANCE SAFE"
                }</span>`
              : `<span class="pill pill-ok">VERIFIED: ${escapeHtml(rules.version || "demo")}</span>`;
        const badgeSecondary =
          res.status === "ACTION_SUGGESTED"
            ? `<span class="pill pill-ok">ACTION READY</span>`
            : `<span class="pill pill-warn">HELD_FOR_HUMAN_APPROVAL</span>`;
        renderAgentResult({
          badgesHtml: badgePrimary + badgeSecondary,
          reply: res.reply,
          traceText: res.trace || "TRACE: backend=flask+sqlite",
          actionable: true,
          title: res.title || "Verified Draft",
          letterType: res.letter_type || null,
        });
        pushHistory(rawQuery, "OK");
        return;
      } catch (err) {
        showToast(`API fallback: ${err.message}`, "warn");
      }
    }

    // Offline local fallback
    const q = rawQuery.toLowerCase();
    const r = computeRiskSummary();
    const blockedTerm = (rules.unsupported_policies || []).find((term) => term && q.includes(term.toLowerCase()));
    if (blockedTerm) {
      renderAgentResult({
        badgesHtml: `<span class="pill pill-block">ABSTAINED &bull; GUARDRAIL</span><span class="pill pill-info">NO EXECUTION</span>`,
        reply: `ABSTAIN_AND_ESCALATE: Request blocked by VIIT policy guardrails (matched restricted policy: "${blockedTerm}").`,
        traceText: `TRACE: policy_check=BLOCKED | matched="${blockedTerm}" | mode=offline`,
        actionable: false,
        title: "",
        letterType: null,
      });
      pushHistory(rawQuery, "BLOCKED");
      addLog("ASSISTANT", `Guardrail abstained on restricted query: "${blockedTerm}"`);
      return;
    }

    if (/\b(document|documents|doc|docs|certificate|missing|tc|income|anti-ragging)\b/.test(q)) {
      const missingText = r.missing.length ? r.missing.map((d) => `• ${d.label} (Risk: ₹${Number(d.penalty) || 0})`).join("\n") : "• None — all documents verified.";
      renderAgentResult({
        badgesHtml: `<span class="pill pill-warn">PREVENTIVE DOC AUDIT</span><span class="pill pill-ok">ACTION READY</span>`,
        reply: `Student: ${profile.name} (${profile.roll})\nMissing Documents (${r.missing.length}):\n${missingText}\n\nNext Action: Open Undertaking Letter to prevent ₹${r.totalPenalty} exposure.`,
        traceText: `TRACE: intent=DOC_AUDIT | missing=${r.missing.length} | mode=offline`,
        actionable: true,
        title: "Missing Documents Undertaking",
        letterType: "missing_docs",
      });
      pushHistory(rawQuery, "OK");
      return;
    }

    if (/\b(condonation|attendance|72|75|shortage|penalty|deadline|deadlines|fine|late fee)\b/.test(q)) {
      const planLine = r.att.isShort ? `Attend next ${r.att.classesNeeded} consecutive class(es) to reach 75%.` : `Safe skip margin: ${r.att.canMiss} class(es).`;
      renderAgentResult({
        badgesHtml: `<span class="pill ${r.att.isShort ? "pill-block" : "pill-ok"}">${r.att.isShort ? "ATTENDANCE RISK" : "ATTENDANCE SAFE"}</span><span class="pill pill-ok">ACTION READY</span>`,
        reply: `Attendance: ${r.att.pct}% (${r.att.attended}/${r.att.total})\nRecovery Plan: ${planLine}\nEstimated Penalty Exposure: ₹${r.totalPenalty}`,
        traceText: `TRACE: intent=RISK_AUDIT | pct=${r.att.pct}% | mode=offline`,
        actionable: true,
        title: r.att.isShort ? "HOD Condonation Letter" : "Penalty / Fee Review",
        letterType: r.att.isShort ? "condonation" : "late_fee",
      });
      pushHistory(rawQuery, "OK");
      return;
    }

    for (const key of Object.keys(rules.tickets || {})) {
      const rule = rules.tickets[key];
      const hit = (rule.keywords || []).find((k) => k && q.includes(k.toLowerCase()));
      if (hit) {
        const reply = currentRole === "parent" ? rule.parentReply : currentRole === "staff" ? rule.staffReply : rule.studentReply;
        renderAgentResult({
          badgesHtml: `<span class="pill pill-ok">VERIFIED: ${escapeHtml(rules.version)}</span><span class="pill pill-warn">HELD_FOR_HUMAN_APPROVAL</span>`,
          reply,
          traceText: `TRACE: rule=tickets.${key} | keyword="${hit}" | mode=offline`,
          actionable: true,
          title: rule.title,
          letterType: key === "od" ? "od_permission" : "escalation",
        });
        pushHistory(rawQuery, "OK");
        return;
      }
    }

    renderAgentResult({
      badgesHtml: `<span class="pill pill-warn">NEEDS CLARIFICATION</span>`,
      reply: "I couldn't map that to a verified campus rule yet. Try asking about Missing Documents, Attendance Condonation, Bus Delay, Hostel Water, Lab Fault, On-Duty (OD), or Exam Circular Summary.",
      traceText: `TRACE: intent=UNMATCHED | mode=offline`,
      actionable: false,
      title: "",
      letterType: null,
    });
    pushHistory(rawQuery, "INFO");
  }

  // Gate Pass
  function syncGatePassFromProfile(notify = true) {
    $("gpName").value = profile.name;
    $("gpRoll").value = profile.roll;
    if (notify) showToast("Gate pass form synced with Student Profile.", "ok");
  }

  function renderGatePasses() {
    syncBadges();
    const sList = $("studentPassList");
    const tList = $("teacherPassQueue");

    if (!gatePasses.length) {
      sList.innerHTML = `<p class="muted small">No gate passes requested yet.</p>`;
      tList.innerHTML = `<p class="muted small">No gate pass requests in queue.</p>`;
      return;
    }

    sList.innerHTML = gatePasses
      .map(
        (p) => `
        <div class="pass-card">
          <div class="pass-visual">
            <div>
              <h4>${escapeHtml(p.id)} &bull; ${escapeHtml(p.name)}</h4>
              <p>
                <span class="pill ${p.status === "APPROVED" ? "pill-ok" : p.status === "REJECTED" ? "pill-block" : "pill-warn"}">${escapeHtml(p.status)}</span>
                <span class="muted small" style="margin-left:6px;">${escapeHtml(p.roll)}</span>
              </p>
              <p>${escapeHtml(p.reason)} &bull; Return by <strong>${escapeHtml(p.ret)}</strong></p>
              <p class="muted small">${escapeHtml(p.notes || "")}${p.reviewedBy ? ` &bull; Reviewed by ${escapeHtml(p.reviewedBy)}` : ""}</p>
            </div>
            ${p.status === "APPROVED" ? buildPassCodeSvg(`${p.id}-${p.roll}`) : ""}
          </div>
        </div>`
      )
      .join("");

    const filtered = gatePasses.filter((p) => {
      if (gpQueueFilter === "PENDING") return p.status === "PENDING";
      if (gpQueueFilter === "DECIDED") return p.status !== "PENDING";
      return true;
    });

    if (!filtered.length) {
      tList.innerHTML = `<p class="muted small">No ${escapeHtml(gpQueueFilter.toLowerCase())} gate pass requests.</p>`;
      return;
    }

    tList.innerHTML = filtered
      .map(
        (p) => `
        <div class="pass-card">
          <h4>${escapeHtml(p.id)} &bull; ${escapeHtml(p.name)} (${escapeHtml(p.roll)})</h4>
          <p>
            <span class="pill ${p.status === "APPROVED" ? "pill-ok" : p.status === "REJECTED" ? "pill-block" : "pill-warn"}">${escapeHtml(p.status)}</span>
            <span style="margin-left:6px;">${escapeHtml(p.reason)} &bull; Return ${escapeHtml(p.ret)}</span>
          </p>
          <p class="muted small">Requested ${escapeHtml(p.createdAt)} &bull; ${escapeHtml(p.notes || "No notes")}</p>
          ${
            p.status === "PENDING"
              ? `<div class="actions">
                  <button class="btn btn-ok btn-sm" type="button" data-gp-decide="${escapeHtml(p.id)}" data-decision="APPROVED">Approve</button>
                  <button class="btn btn-danger btn-sm" type="button" data-gp-decide="${escapeHtml(p.id)}" data-decision="REJECTED">Reject</button>
                </div>`
              : `<p class="muted small">Decision recorded by ${escapeHtml(p.reviewedBy || "Faculty")}.</p>`
          }
        </div>`
      )
      .join("");
  }

  // Teammate Finder
  function renderTeammates() {
    const skill = $("skillFilter").value;
    const search = $("mateSearch").value.trim().toLowerCase();
    const filtered = teammates.filter((m) => {
      const skillOk = skill === "all" || m.skill === skill;
      const textOk = !search || `${m.name} ${m.branch} ${m.skill} ${m.bio}`.toLowerCase().includes(search);
      return skillOk && textOk;
    });

    const list = $("mateList");
    if (!filtered.length) {
      list.innerHTML = `<p class="muted small">No matching teammates found.</p>`;
      return;
    }

    list.innerHTML = filtered
      .map((m) => {
        const invited = invitedMateIds.includes(m.id);
        return `
        <div class="mate-card">
          <h4>${escapeHtml(m.name)}</h4>
          <p><span class="pill pill-ok">${escapeHtml(m.branch)}</span> <span class="pill pill-warn">${escapeHtml(m.skill)}</span></p>
          <p>${escapeHtml(m.bio)}</p>
          <div class="actions">
            <button class="btn btn-sm ${invited ? "btn-ok-soft" : "btn-primary"}" type="button" data-invite-id="${escapeHtml(m.id)}">
              ${invited ? "Invite Drafted ✓" : "Draft Team Invite"}
            </button>
          </div>
        </div>`;
      })
      .join("");
  }

  // Teacher Portal
  function refreshTeacherPortal() {
    syncBadges();
    const ok = Boolean(teacherSession);
    $("teacherLoginCard").classList.toggle("hidden", ok);
    $("teacherEditorCard").classList.toggle("hidden", !ok);
    if (!ok) return;

    $("loggedInAs").textContent = `Signed in as ${teacherSession}${apiConnected ? " (authenticated session token)" : " (offline demo)"}`;
    $("ruleVersionInput").value = rules.version || "";

    const sel = $("ruleCategorySelect");
    const prev = sel.value;
    sel.innerHTML = Object.keys(rules.tickets || {})
      .map((k) => `<option value="${escapeHtml(k)}">${escapeHtml(rules.tickets[k].title)}</option>`)
      .join("");
    if (prev && rules.tickets[prev]) sel.value = prev;

    renderBlockedPolicies();
    loadRuleEditor();
    renderGatePasses();
  }

  function renderBlockedPolicies() {
    $("blockedPoliciesList").innerHTML = (rules.unsupported_policies || [])
      .map(
        (p, i) => `
        <span class="policy-tag">
          ${escapeHtml(p)}
          <button type="button" data-remove-policy="${i}" aria-label="Unblock ${escapeHtml(p)}">&times;</button>
        </span>`
      )
      .join("");
  }

  function loadRuleEditor() {
    const key = $("ruleCategorySelect").value;
    const t = rules.tickets && rules.tickets[key];
    if (!t) return;
    $("ruleTitleInput").value = t.title || "";
    $("ruleKeywordsInput").value = (t.keywords || []).join(", ");
    $("ruleStudentInput").value = t.studentReply || "";
    $("ruleParentInput").value = t.parentReply || "";
    $("ruleStaffInput").value = t.staffReply || "";
  }

  async function persistRules(auditNote) {
    saveJson(STORAGE_KEYS.rules, rules);
    syncBadges();
    if (apiConnected && facultyToken) {
      try {
        await apiFetch("/api/rules", { method: "PUT", body: JSON.stringify(rules) });
        await refreshLogs();
        return true;
      } catch (err) {
        if (err.status === 401) handleExpiredSession();
        else showToast(`Failed to save rules: ${err.message}`, "error");
        return false;
      }
    }
    if (auditNote) addLog("TEACHER", auditNote);
    return true;
  }

  function handleExpiredSession() {
    teacherSession = null;
    facultyToken = null;
    sessionStorage.removeItem(STORAGE_KEYS.facultySession);
    refreshTeacherPortal();
    showToast("Faculty session expired. Please sign in again.", "warn");
  }

  // Navigation
  function switchTab(tab) {
    document.querySelectorAll(".tab-btn").forEach((btn) => {
      const isActive = btn.dataset.tab === tab;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-selected", String(isActive));
    });
    document.querySelectorAll(".tab-panel").forEach((panel) => {
      panel.classList.toggle("hidden", panel.id !== `tab-${tab}`);
    });
    if (tab === "radar") renderRadar();
    if (tab === "actions") generateLetter();
    if (tab === "gatepass") refreshGatePasses();
    if (tab === "teammate") renderTeammates();
    if (tab === "logs") refreshLogs();
    if (tab === "teacher") {
      refreshGatePasses();
      refreshTeacherPortal();
    }
  }

  // Voice
  function startVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      showToast("Voice input requires Chrome or Edge browser.", "warn");
      return;
    }
    const rec = new SR();
    rec.lang = currentRole === "parent" ? "te-IN" : "en-IN";
    const btn = $("micBtn");
    btn.textContent = "Listening...";
    btn.disabled = true;
    rec.onresult = (e) => {
      $("queryInput").value = e.results[0][0].transcript;
      runAgent();
    };
    rec.onerror = () => showToast("Voice capture cancelled or unavailable.", "warn");
    rec.onend = () => {
      btn.textContent = "Speak (TE / EN)";
      btn.disabled = false;
    };
    rec.start();
  }

  function speakLastReply() {
    if (!lastSpokenText) {
      showToast("Run a query first so there is a reply to read aloud.", "warn");
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("Speech synthesis is not supported in this browser.", "warn");
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(lastSpokenText);
    u.lang = currentRole === "parent" ? "te-IN" : "en-IN";
    window.speechSynthesis.speak(u);
    showToast("Playing voice reply…", "info");
  }

  // Event Wiring
  function bindEvents() {
    $("themeToggleBtn").addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    $("riskBadge").addEventListener("click", () => switchTab("radar"));
    $("riskBadge").addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        switchTab("radar");
      }
    });

    document.querySelectorAll("[data-open-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.openTab);
        $("mainTabs").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    $("presetAtRiskBtn").addEventListener("click", () => {
      profile = clone(DEFAULT_PROFILE);
      persistProfile(true);
      showToast("Switched to At-Risk student scenario (72%, 3 missing docs).", "warn");
    });
    $("presetAllClearBtn").addEventListener("click", () => {
      profile = clone(ALL_CLEAR_PRESET);
      persistProfile(true);
      showToast("Switched to All-Clear student scenario (86%, all docs verified).", "ok");
    });

    $("mainTabs").addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (btn) switchTab(btn.dataset.tab);
    });

    $("roleButtons").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-role]");
      if (!btn) return;
      document.querySelectorAll("#roleButtons button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      currentRole = btn.dataset.role;
    });

    $("promptChips").addEventListener("click", (e) => {
      const chip = e.target.closest(".chip[data-query]");
      if (!chip) return;
      $("queryInput").value = chip.dataset.query;
      runAgent();
    });

    $("queryHistory").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-history-idx]");
      if (!btn) return;
      const item = queryHistory[Number(btn.dataset.historyIdx)];
      if (item) {
        $("queryInput").value = item.query;
        runAgent();
      }
    });

    $("runAgentBtn").addEventListener("click", runAgent);
    $("queryInput").addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runAgent();
      }
    });
    $("micBtn").addEventListener("click", startVoice);
    $("speakBtn").addEventListener("click", speakLastReply);
    $("openActionBtn").addEventListener("click", () => openLetterFor(suggestedLetterType || "escalation"));
    $("approveDraftBtn").addEventListener("click", async () => {
      if (!lastDraftActionable || !lastDraftTitle) return;
      await addLog("ASSISTANT", `Approved draft: ${lastDraftTitle} (${profile.roll})`);
      $("approvalMsg").textContent = "Approved and recorded in Audit Log.";
      showToast(`Logged: ${lastDraftTitle}`, "ok");
    });
    $("cancelDraftBtn").addEventListener("click", () => $("resultCard").classList.add("hidden"));

    ["stName", "stRoll", "stBranch", "stSemester", "stAttended", "stTotal"].forEach((id) => {
      $(id).addEventListener("input", readProfileInputs);
    });

    $("docChecklist").addEventListener("change", (e) => {
      const toggle = e.target.closest("[data-doc-toggle]");
      if (!toggle) return;
      const doc = profile.docs.find((d) => d.id === toggle.dataset.docToggle);
      if (doc) {
        doc.verified = toggle.checked;
        persistProfile(true);
      }
    });

    $("docChecklist").addEventListener("click", (e) => {
      const del = e.target.closest("[data-doc-delete]");
      if (!del) return;
      profile.docs = profile.docs.filter((d) => d.id !== del.dataset.docDelete);
      persistProfile(true);
      showToast("Custom document removed.", "info");
    });

    $("addDocForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const label = $("newDocLabel").value.trim();
      const penalty = Math.max(0, Number($("newDocPenalty").value) || 0);
      if (!label) return;
      profile.docs.push({ id: `custom-${Date.now()}`, label, verified: false, penalty, builtin: false });
      $("newDocLabel").value = "";
      $("newDocPenalty").value = "";
      persistProfile(true);
      showToast(`Added "${label}" to Document Vault.`, "ok");
    });

    $("deadlineList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-open-letter]");
      if (btn) openLetterFor(btn.dataset.openLetter);
    });

    // Action Studio
    $("letterType").addEventListener("change", generateLetter);
    $("letterReason").addEventListener("input", generateLetter);
    $("letterDate").addEventListener("change", generateLetter);
    $("submitLetterBtn").addEventListener("click", async () => {
      const typeLabel = $("letterType").selectedOptions[0].textContent;
      await addLog("LETTER", `Approved official draft: ${typeLabel} — ${profile.name} (${profile.roll})`);
      $("letterMsg").textContent = "Official draft approved and recorded in Audit Log.";
      showToast("Application draft saved to Audit Log.", "ok");
    });
    $("copyLetterBtn").addEventListener("click", async () => {
      const ok = await copyText($("letterOutput").value);
      $("letterMsg").textContent = ok ? "Copied application text to clipboard." : "Clipboard access blocked — select and copy manually.";
      showToast(ok ? "Copied to clipboard." : "Could not copy automatically.", ok ? "ok" : "warn");
    });
    $("downloadLetterBtn").addEventListener("click", () => {
      downloadFile(`VIIT_${profile.roll}_${$("letterType").value}.txt`, $("letterOutput").value, "text/plain;charset=utf-8");
      showToast("Downloaded formal letter (.txt).", "ok");
    });
    $("printLetterBtn").addEventListener("click", () => window.print());

    // HackSandbox Form
    $("sandboxForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const teamName = $("sbTeamName").value.trim();
      const leadRoll = $("sbLeadRoll").value.trim().toUpperCase();
      const regulation = $("sbRegulation").value;
      const attendance = Number($("sbAttendance").value);
      const track = $("sbTrack").value;
      const size = Math.max(1, Math.min(6, Number($("sbSize").value) || 1));

      let approved = false;
      let errors = [];
      let passId = null;

      if (apiConnected) {
        try {
          const res = await apiFetch("/api/sandbox/validate", {
            method: "POST",
            body: JSON.stringify({
              team_name: teamName,
              lead_roll: leadRoll,
              attendance,
              id_dress: $("sbIdDress").checked,
              anti_ragging: $("sbRagging").checked,
              infrastructure_clearance: $("sbInfra").checked,
            }),
          });
          approved = Boolean(res.approved);
          errors = res.errors || [];
          passId = res.pass_id || null;
          await refreshLogs();
        } catch (err) {
          showToast(`Validation error: ${err.message}`, "error");
          return;
        }
      } else {
        if (!Number.isFinite(attendance) || attendance < 75) errors.push(`Lowest member attendance (${attendance || 0}%) is below the 75% autonomous threshold.`);
        if (!$("sbIdDress").checked) errors.push("VIIT ID card and dress code undertaking is unchecked.");
        if (!$("sbRagging").checked) errors.push("Anti-Ragging & Discipline Cell undertaking is unchecked.");
        if (!$("sbInfra").checked) errors.push("Dean infrastructure safety clearance undertaking is unchecked.");
        approved = !errors.length;
        passId = approved ? `VIIT-SBX-${Math.floor(100000 + Math.random() * 900000)}` : null;
        addLog("SANDBOX", approved ? `Approved pass ${passId} for ${teamName} (${leadRoll})` : `Blocked pass request for ${teamName} (${leadRoll})`);
      }

      const out = $("sandboxOutput");
      if (!approved) {
        out.className = "status-box rejected";
        out.innerHTML = `
          <h4 style="color:var(--red-text);">Sandbox Eligibility Blocked</h4>
          <ul style="padding-left:18px; margin:8px 0 0; font-size:0.84rem;">
            ${errors.map((err) => `<li>${escapeHtml(err)}</li>`).join("")}
          </ul>`;
        showToast("Sandbox validation failed — review checklist.", "error");
        return;
      }

      out.className = "status-box approved";
      out.innerHTML = `
        <div class="pass-visual">
          <div>
            <h4 style="color:var(--green-text);">Sandbox Pass Approved</h4>
            <p style="margin:4px 0; font-size:0.86rem;"><strong>Pass ID:</strong> <code>${escapeHtml(passId)}</code></p>
            <p style="margin:4px 0; font-size:0.84rem;"><strong>${escapeHtml(teamName)}</strong> (${escapeHtml(leadRoll)}) &bull; ${size} member(s)</p>
            <p style="margin:4px 0; font-size:0.82rem;" class="muted">${escapeHtml(regulation)} &bull; ${attendance}% min attendance &bull; ${escapeHtml(track)}</p>
          </div>
          ${buildPassCodeSvg(`${passId}-${leadRoll}`)}
        </div>
        <div class="actions">
          <button class="btn btn-sm btn-ghost" type="button" id="printSandboxPassBtn">Print Pass</button>
        </div>`;
      const printBtn = $("printSandboxPassBtn");
      if (printBtn) printBtn.addEventListener("click", () => window.print());
      showToast(`Sandbox Pass issued: ${passId}`, "ok");
    });

    // Gate Pass Form
    $("syncGpProfileBtn").addEventListener("click", () => syncGatePassFromProfile(true));
    $("gatePassForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!$("gpParentOk").checked) {
        showToast("Please confirm parent/guardian notification before submitting.", "warn");
        return;
      }
      const payload = {
        name: $("gpName").value.trim(),
        roll: $("gpRoll").value.trim().toUpperCase(),
        reason: $("gpReason").value,
        return_time: $("gpReturn").value,
        notes: $("gpNotes").value.trim(),
      };

      if (apiConnected) {
        try {
          const res = await apiFetch("/api/gatepasses", { method: "POST", body: JSON.stringify(payload) });
          await refreshGatePasses();
          await refreshLogs();
          $("gpSubmitMsg").textContent = `Submitted ${res.id} to SQLite. Awaiting approval inside the Faculty Portal.`;
          showToast(`Gate pass ${res.id} submitted.`, "ok");
        } catch (err) {
          showToast(`Could not submit gate pass: ${err.message}`, "error");
        }
        return;
      }

      const pass = {
        id: `VIIT-GP-${Math.floor(1000 + Math.random() * 9000)}`,
        name: payload.name,
        roll: payload.roll,
        reason: payload.reason,
        ret: payload.return_time,
        notes: payload.notes,
        status: "PENDING",
        createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      gatePasses.unshift(pass);
      saveJson(STORAGE_KEYS.passes, gatePasses);
      renderGatePasses();
      addLog("GATE_PASS", `Requested ${pass.id} for ${pass.name} (${pass.roll}) — ${pass.reason}`);
      $("gpSubmitMsg").textContent = `Submitted ${pass.id}. Awaiting approval inside the Faculty Portal.`;
      showToast(`Gate pass ${pass.id} submitted.`, "ok");
    });

    // Teammate Finder
    $("toggleAddMateBtn").addEventListener("click", () => $("addMateForm").classList.toggle("hidden"));
    $("cancelAddMateBtn").addEventListener("click", () => $("addMateForm").classList.add("hidden"));
    $("addMateForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const mate = {
        id: `tm-${Date.now()}`,
        name: $("mateName").value.trim(),
        branch: $("mateBranch").value.trim(),
        skill: $("mateSkill").value,
        bio: $("mateBio").value.trim(),
      };
      teammates.unshift(mate);
      saveJson(STORAGE_KEYS.mates, teammates);
      e.target.reset();
      $("addMateForm").classList.add("hidden");
      renderTeammates();
      await addLog("TEAMMATE", `Published teammate profile: ${mate.name} (${mate.skill})`);
      showToast(`Profile published for ${mate.name}.`, "ok");
    });
    $("skillFilter").addEventListener("change", renderTeammates);
    $("mateSearch").addEventListener("input", renderTeammates);
    $("mateList").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-invite-id]");
      if (!btn) return;
      const mate = teammates.find((m) => m.id === btn.dataset.inviteId);
      if (!mate) return;
      if (!invitedMateIds.includes(mate.id)) {
        invitedMateIds.push(mate.id);
        saveJson(STORAGE_KEYS.invites, invitedMateIds);
        await addLog("TEAMMATE", `Drafted team invite for ${mate.name} (${mate.skill})`);
        showToast(`Invite drafted for ${mate.name}.`, "ok");
      } else {
        invitedMateIds = invitedMateIds.filter((id) => id !== mate.id);
        saveJson(STORAGE_KEYS.invites, invitedMateIds);
        showToast(`Removed draft invite for ${mate.name}.`, "info");
      }
      renderTeammates();
    });

    // Audit Logs
    $("logFilter").addEventListener("change", renderLogs);
    $("logSearch").addEventListener("input", renderLogs);
    $("exportLogsCsvBtn").addEventListener("click", () => {
      if (!actionLogs.length) return showToast("No logs to export yet.", "warn");
      const csvCell = (s) => `"${String(s).replace(/"/g, '""')}"`;
      const rows = [["Timestamp", "Category", "Action"], ...actionLogs.map((l) => [l.timestamp, l.category, l.text])];
      downloadFile("campuscopilot_audit_log.csv", rows.map((r) => r.map(csvCell).join(",")).join("\n"), "text/csv;charset=utf-8");
      showToast("Exported audit log as CSV.", "ok");
    });
    $("clearLogsBtn").addEventListener("click", async () => {
      if (!actionLogs.length) return;
      if (apiConnected) {
        if (!facultyToken) return showToast("Sign in to Faculty Portal first to clear server audit logs.", "warn");
        if (!window.confirm("Clear all server-side audit log entries?")) return;
        try {
          await apiFetch("/api/logs", { method: "DELETE" });
          await refreshLogs();
          showToast("Server audit log cleared.", "info");
        } catch (err) {
          if (err.status === 401) handleExpiredSession();
          else showToast(err.message, "error");
        }
        return;
      }
      if (!window.confirm("Clear all recorded audit log entries?")) return;
      actionLogs = [];
      saveJson(STORAGE_KEYS.logs, actionLogs);
      renderLogs();
      showToast("Audit log cleared.", "info");
    });

    // Faculty Login
    $("teacherLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = $("teacherEmail").value.trim().toLowerCase();
      const pin = $("teacherPin").value.trim();

      if (apiConnected) {
        try {
          const res = await apiFetch("/api/faculty/login", { method: "POST", body: JSON.stringify({ email, pin }) });
          facultyToken = res.token;
          teacherSession = res.email;
          sessionStorage.setItem(STORAGE_KEYS.facultySession, JSON.stringify({ email: teacherSession, token: facultyToken }));
          $("loginError").textContent = "";
          $("teacherPin").value = "";
          await refreshLogs();
          refreshTeacherPortal();
          showToast("Authenticated with Flask backend.", "ok");
        } catch (err) {
          $("loginError").textContent = err.message || "Invalid credentials.";
        }
        return;
      }

      if (email === OFFLINE_TEACHER_CREDS.email && pin === OFFLINE_TEACHER_CREDS.pin) {
        teacherSession = OFFLINE_TEACHER_CREDS.email;
        facultyToken = null;
        sessionStorage.setItem(STORAGE_KEYS.facultySession, JSON.stringify({ email: teacherSession, token: null }));
        $("loginError").textContent = "";
        $("teacherPin").value = "";
        addLog("TEACHER", `Faculty signed in (offline): ${teacherSession}`);
        refreshTeacherPortal();
        showToast("Welcome to the Faculty Portal (Offline Demo).", "ok");
      } else {
        $("loginError").textContent = "Invalid credentials. Use faculty@viit.edu.in / VIIT2026.";
      }
    });

    $("teacherLogoutBtn").addEventListener("click", async () => {
      if (apiConnected && facultyToken) {
        try {
          await apiFetch("/api/faculty/logout", { method: "POST" });
        } catch {
          // ignore
        }
      } else {
        addLog("TEACHER", `Faculty signed out: ${teacherSession}`);
      }
      teacherSession = null;
      facultyToken = null;
      sessionStorage.removeItem(STORAGE_KEYS.facultySession);
      await refreshLogs();
      refreshTeacherPortal();
      showToast("Signed out of Faculty Portal.", "info");
    });

    $("resetDemoDataBtn").addEventListener("click", async () => {
      if (!window.confirm("Reset profile, gate passes, rules, and audit logs to default hackathon demo state?")) return;
      if (apiConnected && facultyToken) {
        try {
          await apiFetch("/api/demo/reset", { method: "POST" });
          await refreshFromApi();
          teammates = clone(DEFAULT_TEAMMATES);
          invitedMateIds = [];
          saveJson(STORAGE_KEYS.mates, teammates);
          saveJson(STORAGE_KEYS.invites, invitedMateIds);
          renderAll();
          showToast("Server database reset to demo defaults.", "ok");
        } catch (err) {
          if (err.status === 401) handleExpiredSession();
          else showToast(err.message, "error");
        }
        return;
      }
      rules = clone(DEFAULT_RULES);
      gatePasses = [];
      profile = clone(DEFAULT_PROFILE);
      actionLogs = [];
      teammates = clone(DEFAULT_TEAMMATES);
      invitedMateIds = [];
      saveJson(STORAGE_KEYS.rules, rules);
      saveJson(STORAGE_KEYS.passes, gatePasses);
      saveJson(STORAGE_KEYS.profile, profile);
      saveJson(STORAGE_KEYS.logs, actionLogs);
      saveJson(STORAGE_KEYS.mates, teammates);
      saveJson(STORAGE_KEYS.invites, invitedMateIds);
      renderAll();
      showToast("All demo data reset to defaults.", "ok");
    });

    $("gpQueueFilter").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      gpQueueFilter = btn.dataset.filter;
      document.querySelectorAll("#gpQueueFilter button").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderGatePasses();
    });

    $("teacherPassQueue").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-gp-decide]");
      if (!btn || !teacherSession) return;
      const pid = btn.dataset.gpDecide;
      const decision = btn.dataset.decision;

      if (apiConnected) {
        try {
          await apiFetch(`/api/gatepasses/${encodeURIComponent(pid)}`, {
            method: "PATCH",
            body: JSON.stringify({ decision }),
          });
          await refreshGatePasses();
          await refreshLogs();
          showToast(`${pid} ${decision.toLowerCase()} (saved to SQLite).`, decision === "APPROVED" ? "ok" : "warn");
        } catch (err) {
          if (err.status === 401) handleExpiredSession();
          else showToast(err.message, "error");
        }
        return;
      }

      const pass = gatePasses.find((p) => p.id === pid);
      if (!pass) return;
      pass.status = decision;
      pass.reviewedBy = teacherSession;
      saveJson(STORAGE_KEYS.passes, gatePasses);
      renderGatePasses();
      addLog("TEACHER", `Gate pass ${pid} marked ${decision}`);
      showToast(`${pid} ${decision.toLowerCase()}.`, decision === "APPROVED" ? "ok" : "warn");
    });

    // Policy guardrails
    $("addPolicyForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = $("newBlockedRule").value.trim().toLowerCase();
      if (!val) return;
      if (!rules.unsupported_policies.includes(val)) {
        rules.unsupported_policies.push(val);
        const ok = await persistRules(`Blocked restricted policy term: "${val}"`);
        if (ok) {
          renderBlockedPolicies();
          showToast(`Blocked policy: "${val}"`, "ok");
        }
      } else {
        showToast(`"${val}" is already blocked.`, "warn");
      }
      $("newBlockedRule").value = "";
    });

    $("blockedPoliciesList").addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-remove-policy]");
      if (!btn) return;
      const idx = Number(btn.dataset.removePolicy);
      const removed = rules.unsupported_policies.splice(idx, 1)[0];
      const ok = await persistRules(`Unblocked policy term: "${removed}"`);
      if (ok) {
        renderBlockedPolicies();
        showToast(`Unblocked "${removed}".`, "info");
      }
    });

    // Rules editor
    $("ruleCategorySelect").addEventListener("change", loadRuleEditor);
    $("saveRuleBtn").addEventListener("click", async () => {
      const key = $("ruleCategorySelect").value;
      const t = rules.tickets && rules.tickets[key];
      if (!t) return;
      rules.version = $("ruleVersionInput").value.trim() || rules.version;
      t.title = $("ruleTitleInput").value.trim() || t.title;
      t.keywords = $("ruleKeywordsInput").value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      t.studentReply = $("ruleStudentInput").value.trim();
      t.parentReply = $("ruleParentInput").value.trim();
      t.staffReply = $("ruleStaffInput").value.trim();
      const ok = await persistRules(`Updated rule: ${t.title} (${rules.version})`);
      if (ok) {
        refreshTeacherPortal();
        $("ruleSaveMsg").textContent = apiConnected
          ? "Saved to rules.json on server and active immediately."
          : "Rule changes saved locally and active immediately.";
        showToast("Saved rules.json changes.", "ok");
      }
    });
    $("exportRulesBtn").addEventListener("click", () => {
      downloadFile("rules.json", JSON.stringify(rules, null, 2), "application/json;charset=utf-8");
      showToast("Exported rules.json.", "ok");
    });
    $("importRulesInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed !== "object" || !parsed.tickets || !Array.isArray(parsed.unsupported_policies)) {
          throw new Error("Invalid rules.json schema");
        }
        rules = parsed;
        const ok = await persistRules(`Imported rules.json (${rules.version || "custom"})`);
        if (ok) {
          refreshTeacherPortal();
          showToast("Imported rules.json successfully.", "ok");
        }
      } catch {
        showToast("Invalid rules.json file. Expected { version, unsupported_policies, tickets }.", "error");
      } finally {
        e.target.value = "";
      }
    });
    $("resetRulesBtn").addEventListener("click", async () => {
      rules = clone(DEFAULT_RULES);
      const ok = await persistRules("Reset rules.json to defaults");
      if (ok) {
        refreshTeacherPortal();
        showToast("Rules reset to default verified set.", "info");
      }
    });
  }

  function renderAll() {
    updateApiBadge();
    syncBadges();
    renderRadar();
    generateLetter();
    syncGatePassFromProfile(false);
    renderGatePasses();
    renderTeammates();
    renderLogs();
    renderQueryHistory();
    refreshTeacherPortal();
  }

  async function initBackend() {
    if (window.location.protocol === "file:") {
      apiConnected = false;
      renderAll();
      return;
    }
    try {
      const health = await apiFetch("/api/health");
      if (health && health.status === "ok") {
        apiConnected = true;
        await refreshFromApi();
      }
    } catch {
      apiConnected = false;
    }
    renderAll();
  }

  // Boot
  initTheme();
  $("letterDate").value = new Date().toISOString().slice(0, 10);
  bindEvents();
  renderAll();
  initBackend();
})();
