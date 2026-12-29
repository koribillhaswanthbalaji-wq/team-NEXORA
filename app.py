import json
import os
import secrets
import sqlite3
from datetime import datetime, timezone
from functools import wraps
from pathlib import Path

from flask import Flask, g, jsonify, request, send_from_directory

ROOT = Path(__file__).resolve().parent
IS_VERCEL = bool(os.getenv("VERCEL"))
DB_PATH = Path(os.getenv("DB_PATH", "/tmp/campus_copilot.db" if IS_VERCEL else str(ROOT / "campus_copilot.db")))
RULES_PATH = ROOT / "rules.json"
RUNTIME_RULES_PATH = Path("/tmp/rules.json") if IS_VERCEL else RULES_PATH
STATIC_FILES = {"index.html", "styles.css", "app.js"}

app = Flask(__name__, static_folder=None)
app.config["MAX_CONTENT_LENGTH"] = 8 * 1024 * 1024

DEFAULT_DOCS = [
    {"id": "id_card", "label": "College ID Card & Fee Receipt", "verified": True, "penalty": 0, "builtin": True},
    {"id": "anti_ragging", "label": "Anti-Ragging Undertaking (Signed)", "verified": False, "penalty": 500, "builtin": True},
    {"id": "income_cert", "label": "Income / EWS Certificate (Scholarship)", "verified": False, "penalty": 1000, "builtin": True},
    {"id": "tc_orig", "label": "Original Transfer Certificate (TC)", "verified": True, "penalty": 0, "builtin": True},
    {"id": "med_cert", "label": "Medical Leave Certificate (for Shortage)", "verified": False, "penalty": 0, "builtin": True},
]

DEFAULT_PROFILE_SEED = {
    "name": "Koribilli Haswanth Balaji",
    "roll": "26L31A0401",
    "branch": "1st Year B.Tech ECE",
    "semester": "1st Sem",
    "attended": 72,
    "total": 100,
    "attendance": 72.0,
}

DEFAULT_RULES = {
    "campus": "VIIT_Visakhapatnam",
    "version": "v2026.12-verified",
    "unsupported_policies": ["detained waiver", "fake attendance", "proxy attendance", "bypass exam fee"],
    "tickets": {
        "bus": {
            "title": "Duvvada Bus Delay Ticket",
            "keywords": ["bus", "duvvada", "transport", "late", "delay", "route"],
            "studentReply": "Verified [VIIT-TR-01]: Duvvada route delay captured. Ticket drafted for VIIT Transport Cell (SLA: 2 hours). Status: HELD_FOR_HUMAN_APPROVAL.",
            "parentReply": "నమస్కారం. దువ్వాడ బస్సు ఆలస్యం గురించి VIIT ట్రాన్స్‌పోర్ట్ విభాగానికి ఫిర్యాదు సిద్ధం చేయబడింది. ఆమోదం తర్వాత నమోదు చేయబడుతుంది.",
            "staffReply": "CATEGORY: TRANSPORT_DELAY\nOWNER: VIIT_Transport_Cell\nPRIORITY: HIGH\nSLA: 2_HOURS\nACTION: HELD_FOR_HUMAN_APPROVAL",
        },
        "hostel": {
            "title": "Hostel Maintenance Ticket",
            "keywords": ["hostel", "water", "mess", "food", "block", "electricity", "wifi"],
            "studentReply": "Verified [VIIT-HS-02]: Hostel maintenance issue logged. Draft routed to Hostel Warden Office (SLA: 4 hours). Status: HELD_FOR_HUMAN_APPROVAL.",
            "parentReply": "నమస్కారం. హాస్టల్ నీటి/వసతి సమస్యపై వార్డెన్ గారికి ఫిర్యాదు డ్రాఫ్ట్ సిద్ధంగా ఉంది. ఆమోదం తర్వాత పంపబడుతుంది.",
            "staffReply": "CATEGORY: HOSTEL_MAINTENANCE\nOWNER: Hostel_Warden_Office\nPRIORITY: MEDIUM\nSLA: 4_HOURS\nACTION: HELD_FOR_HUMAN_APPROVAL",
        },
        "lab": {
            "title": "ECE Lab Fault Report",
            "keywords": ["lab", "equipment", "computer", "ece", "oscilloscope", "broken", "sensor", "cro"],
            "studentReply": "Verified [VIIT-ECE-03]: Lab equipment fault recorded. Draft prepared for ECE Lab In-Charge (SLA: Next lab session). Status: HELD_FOR_HUMAN_APPROVAL.",
            "parentReply": "నమస్కారం. ECE ల్యాబ్ పరికరాల సమస్య గురించి ల్యాబ్ ఇన్‌ఛార్జ్‌కు డ్రాఫ్ట్ సిద్ధం చేయబడింది.",
            "staffReply": "CATEGORY: LAB_EQUIPMENT_FAULT\nOWNER: ECE_Lab_Incharge\nPRIORITY: MEDIUM\nSLA: NEXT_SESSION\nACTION: HELD_FOR_HUMAN_APPROVAL",
        },
        "circular": {
            "title": "1st Year ECE Circular Summary",
            "keywords": ["circular", "exam", "mid", "schedule", "marindi", "summary", "date", "syllabus"],
            "studentReply": "Verified [VIIT-CIR-2026-12]: Carry College ID card to all lab & exam halls. Mid-exam registration and missing document verification window are open.",
            "parentReply": "నమస్కారం. 1వ సంవత్సరం ECE పరీక్షలకు కాలేజ్ ఐడి కార్డ్ మరియు పత్రాల ధృవీకరణ తప్పనిసరి.",
            "staffReply": "QUERY_TYPE: CIRCULAR_DIFF_SUMMARY\nSOURCE: rules.json -> VIIT-CIR-2026-12\nACTION: READ_ONLY_SUMMARY",
        },
        "od": {
            "title": "Hackathon / Event On-Duty (OD) Draft",
            "keywords": ["od", "on duty", "hackathon", "workshop", "competition", "permission"],
            "studentReply": "Verified [VIIT-OD-04]: On-Duty (OD) permission request requires mentor endorsement and event registration proof. Ready-to-submit OD letter is available in Action Studio.",
            "parentReply": "నమస్కారం. హ్యాకథాన్ / వర్క్‌షాప్ కోసం On-Duty (OD) అనుమతి లేఖ సిద్ధం చేయబడింది. ఫ్యాకల్టీ సంతకం అవసరం.",
            "staffReply": "CATEGORY: ON_DUTY_PERMISSION\nOWNER: Department_HOD_ECE\nPREREQUISITE: Mentor_Sign + Event_Proof\nACTION: HELD_FOR_HUMAN_APPROVAL",
        },
    },
}


def utc_now():
    return datetime.now(timezone.utc).isoformat()


def connect_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def ensure_column(db, table, column, definition):
    cols = {row["name"] for row in db.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        db.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db():
    with connect_db() as db:
        db.executescript(
            """
            CREATE TABLE IF NOT EXISTS profile (
                id INTEGER PRIMARY KEY CHECK (id=1),
                name TEXT NOT NULL DEFAULT '',
                roll TEXT NOT NULL DEFAULT '',
                branch TEXT NOT NULL DEFAULT '',
                semester TEXT NOT NULL DEFAULT '1st Sem',
                attended INTEGER NOT NULL DEFAULT 72,
                total INTEGER NOT NULL DEFAULT 100,
                attendance REAL NOT NULL DEFAULT 72,
                docs_json TEXT NOT NULL DEFAULT '[]',
                updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS gatepasses (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                roll TEXT NOT NULL,
                reason TEXT NOT NULL,
                return_time TEXT NOT NULL,
                notes TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'PENDING',
                reviewed_by TEXT,
                created_at TEXT NOT NULL,
                reviewed_at TEXT
            );
            CREATE TABLE IF NOT EXISTS action_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL DEFAULT 'GENERAL',
                message TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                email TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            """
        )
        # Safe migrations if reusing an older campus_copilot.db
        ensure_column(db, "profile", "semester", "TEXT NOT NULL DEFAULT '1st Sem'")
        ensure_column(db, "profile", "attended", "INTEGER NOT NULL DEFAULT 72")
        ensure_column(db, "profile", "total", "INTEGER NOT NULL DEFAULT 100")
        ensure_column(db, "action_logs", "category", "TEXT NOT NULL DEFAULT 'GENERAL'")

        row = db.execute("SELECT id FROM profile WHERE id=1").fetchone()
        if not row:
            db.execute(
                """INSERT INTO profile(id, name, roll, branch, semester, attended, total, attendance, docs_json, updated_at)
                   VALUES(1, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    DEFAULT_PROFILE_SEED["name"],
                    DEFAULT_PROFILE_SEED["roll"],
                    DEFAULT_PROFILE_SEED["branch"],
                    DEFAULT_PROFILE_SEED["semester"],
                    DEFAULT_PROFILE_SEED["attended"],
                    DEFAULT_PROFILE_SEED["total"],
                    DEFAULT_PROFILE_SEED["attendance"],
                    json.dumps(DEFAULT_DOCS),
                    utc_now(),
                ),
            )
    if not RUNTIME_RULES_PATH.exists():
        seed_text = RULES_PATH.read_text(encoding="utf-8") if RULES_PATH.exists() else json.dumps(DEFAULT_RULES, indent=2, ensure_ascii=False)
        RUNTIME_RULES_PATH.write_text(seed_text, encoding="utf-8")


def log_action(message, category="GENERAL"):
    with connect_db() as db:
        db.execute(
            "INSERT INTO action_logs(category, message, created_at) VALUES(?, ?, ?)",
            (str(category)[:32].upper(), str(message)[:1000], utc_now()),
        )


def get_profile():
    with connect_db() as db:
        row = db.execute("SELECT * FROM profile WHERE id=1").fetchone()
    data = dict(row)
    data["docs"] = json.loads(data.pop("docs_json"))
    total = max(1, int(data.get("total") or 100))
    attended = max(0, min(total, int(data.get("attended") or 0)))
    data["total"] = total
    data["attended"] = attended
    data["attendance"] = round((attended / total) * 100, 1)
    return data


def get_rules():
    for candidate in (RUNTIME_RULES_PATH, RULES_PATH):
        try:
            if candidate.exists():
                return json.loads(candidate.read_text(encoding="utf-8"))
        except Exception:
            continue
    return DEFAULT_RULES


def risk_summary(profile):
    missing = [d for d in profile["docs"] if not d.get("verified")]
    total = max(1, int(profile.get("total") or 100))
    attended = max(0, min(total, int(profile.get("attended") or 0)))
    attendance = round((attended / total) * 100, 1)
    att_short = attendance < 75
    classes_needed = max(1, -(-int(3 * total - 4 * attended) // 1)) if att_short else 0
    can_miss = max(0, (4 * attended - 3 * total) // 3) if not att_short else 0
    doc_penalty = sum(int(d.get("penalty", 0) or 0) for d in missing)
    condonation_estimate = 1000 if att_short else 0
    active_deadlines = int(len(missing) > 0) + int(att_short) + int(len(missing) > 0 or att_short)
    return {
        "missing": missing,
        "missing_count": len(missing),
        "attendance": attendance,
        "attendance_below_demo_threshold": att_short,
        "classes_needed": classes_needed,
        "can_miss": can_miss,
        "estimated_penalty_exposure": doc_penalty + condonation_estimate,
        "deadline_count": active_deadlines,
    }


def faculty_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        token = request.headers.get("X-Faculty-Token", "")
        if not token:
            return jsonify({"error": "Faculty authentication required"}), 401
        with connect_db() as db:
            row = db.execute("SELECT email FROM sessions WHERE token=?", (token,)).fetchone()
        if not row:
            return jsonify({"error": "Faculty authentication required"}), 401
        g.faculty_email = row["email"]
        return fn(*args, **kwargs)

    return wrapper


# Static Frontend (explicit allowlist — never exposes .db, .py, or .venv)
@app.get("/")
def home():
    return send_from_directory(ROOT, "index.html")


@app.get("/<path:filename>")
def static_asset(filename):
    if filename not in STATIC_FILES:
        return jsonify({"error": "Not found"}), 404
    return send_from_directory(ROOT, filename)


# API Routes
@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "service": "CampusCopilot AI API", "version": "1.1", "storage": "sqlite"})


@app.get("/api/profile")
def profile_get():
    p = get_profile()
    return jsonify({"profile": p, "risk": risk_summary(p)})


@app.put("/api/profile")
def profile_put():
    data = request.get_json(silent=True) or {}
    old = get_profile()
    name = str(data.get("name", old["name"]))[:120]
    roll = str(data.get("roll", old["roll"]))[:60].upper()
    branch = str(data.get("branch", old["branch"]))[:120]
    semester = str(data.get("semester", old.get("semester", "1st Sem")))[:40]

    try:
        if "total" in data and "attended" in data:
            total = max(1, min(1000, int(round(float(data["total"])))))
            attended = max(0, min(total, int(round(float(data["attended"])))))
            attendance = round((attended / total) * 100, 1)
        else:
            attendance = max(0.0, min(100.0, float(data.get("attendance", old["attendance"]))))
            total = old["total"]
            attended = int(round((attendance / 100.0) * total))
    except (TypeError, ValueError):
        return jsonify({"error": "Attendance values must be valid numbers"}), 400

    docs = data.get("docs", old["docs"])
    if not isinstance(docs, list):
        return jsonify({"error": "docs must be a list"}), 400
    clean_docs = []
    for item in docs[:50]:
        if isinstance(item, dict) and item.get("id") and item.get("label"):
            clean_docs.append(
                {
                    "id": str(item["id"])[:64],
                    "label": str(item["label"])[:160],
                    "verified": bool(item.get("verified")),
                    "penalty": max(0, int(item.get("penalty", 0) or 0)),
                    "builtin": bool(item.get("builtin", False)),
                }
            )

    with connect_db() as db:
        db.execute(
            """UPDATE profile
               SET name=?, roll=?, branch=?, semester=?, attended=?, total=?, attendance=?, docs_json=?, updated_at=?
               WHERE id=1""",
            (name, roll, branch, semester, attended, total, attendance, json.dumps(clean_docs), utc_now()),
        )
    p = get_profile()
    return jsonify({"profile": p, "risk": risk_summary(p)})


@app.post("/api/agent")
def agent():
    data = request.get_json(silent=True) or {}
    query = str(data.get("query", "")).strip()
    role = str(data.get("role", "student"))
    if not query:
        return jsonify({"error": "Please enter a question"}), 400
    q = query.lower()
    rules = get_rules()
    blocked = rules.get("unsupported_policies", [])
    matched_block = next((str(term) for term in blocked if term and str(term).lower() in q), None)
    if matched_block:
        log_action(f'Guardrail abstained on restricted query: "{matched_block}"', "ASSISTANT")
        return jsonify(
            {
                "category": "blocked",
                "title": "Policy guardrail",
                "reply": (
                    f'ABSTAIN_AND_ESCALATE: Request blocked by VIIT policy guardrails (matched restricted policy: "{matched_block}"). '
                    "Please contact the authorised college office for a legitimate process."
                ),
                "trace": f'TRACE: policy_check=BLOCKED | matched="{matched_block}" | rules={rules.get("version")} | backend=sqlite',
                "letter_type": None,
                "status": "ABSTAINED",
            }
        )

    p = get_profile()
    risk = risk_summary(p)
    if any(x in q for x in ["document", "docs", "certificate", "missing", "tc"]):
        missing = risk["missing"]
        detail = "\n".join(f"• {d['label']} (demo estimate ₹{d.get('penalty', 0)})" for d in missing) or "• No missing documents marked."
        if role == "parent":
            reply = f"నమస్కారం. విద్యార్థి: {p['name'] or 'Student'} ({p['roll']}). పెండింగ్ డాక్యుమెంట్లు: {len(missing)}. అంచనా జరిమానా ప్రమాదం: ₹{risk['estimated_penalty_exposure']}."
        elif role == "staff":
            reply = f"QUERY_TYPE: DOCUMENT_AUDIT\nSTUDENT: {p['name']} ({p['roll']})\nMISSING_COUNT: {len(missing)}\nEST_PENALTY: INR_{risk['estimated_penalty_exposure']}\nNEXT_ACTION: GENERATE_UNDERTAKING"
        else:
            reply = (
                f"Student: {p['name'] or 'Student'} ({p['roll'] or 'Roll not added'})\n"
                f"Missing documents: {len(missing)}\n{detail}\n\n"
                f"Next step: open Action Studio to prepare the pending-document undertaking before the deadline."
            )
        return jsonify(
            {
                "category": "documents",
                "title": "Preventive document audit",
                "reply": reply,
                "trace": f"TRACE: intent=DOC_AUDIT | missing={len(missing)} | backend=flask+sqlite",
                "letter_type": "missing_docs",
                "status": "ACTION_SUGGESTED",
                "risk": risk,
            }
        )

    if any(x in q for x in ["attendance", "condonation", "penalty", "deadline", "fine", "fee", "72", "75", "shortage"]):
        letter = "condonation" if risk["attendance_below_demo_threshold"] else "late_fee"
        plan = (
            f"Attend next {risk['classes_needed']} consecutive class(es) to reach 75%."
            if risk["attendance_below_demo_threshold"]
            else f"Safe skip margin: {risk['can_miss']} class(es) while staying ≥ 75%."
        )
        if role == "parent":
            reply = f"నమస్కారం. {p['name']} హాజరు: {risk['attendance']}% ({p['attended']}/{p['total']}). {plan} అంచనా జరిమానా: ₹{risk['estimated_penalty_exposure']}."
        elif role == "staff":
            reply = f"QUERY_TYPE: ATTENDANCE_RISK\nSTUDENT: {p['roll']}\nATTENDANCE: {risk['attendance']}% ({p['attended']}/{p['total']})\nEST_PENALTY: INR_{risk['estimated_penalty_exposure']}\nACTION: {'DRAFT_CONDONATION' if risk['attendance_below_demo_threshold'] else 'NO_PENALTY'}"
        else:
            reply = (
                f"Attendance: {risk['attendance']}% ({p['attended']}/{p['total']} classes — demo threshold 75%)\n"
                f"Recovery Plan: {plan}\n"
                f"Estimated exposure shown by this demo: ₹{risk['estimated_penalty_exposure']}.\n"
                "Next step: submit any required application before the official deadline."
            )
        return jsonify(
            {
                "category": "attendance_deadline",
                "title": "Preventive risk warning",
                "reply": reply,
                "trace": f"TRACE: intent=RISK_AUDIT | pct={risk['attendance']}% | backend=flask+sqlite",
                "letter_type": letter,
                "status": "ACTION_SUGGESTED",
                "risk": risk,
            }
        )

    for key, ticket in rules.get("tickets", {}).items():
        hit = next((str(k) for k in ticket.get("keywords", []) if k and str(k).lower() in q), None)
        if hit:
            reply_key = "parentReply" if role == "parent" else "staffReply" if role == "staff" else "studentReply"
            return jsonify(
                {
                    "category": key,
                    "title": ticket.get("title", key),
                    "reply": ticket.get(reply_key, ""),
                    "trace": f'TRACE: rule=tickets.{key} | keyword="{hit}" | mode={role} | rules={rules.get("version")} | backend=flask+sqlite',
                    "letter_type": "od_permission" if key == "od" else "escalation",
                    "status": "HELD_FOR_HUMAN_APPROVAL",
                }
            )

    return jsonify(
        {
            "category": "clarification",
            "title": "Need a little more detail",
            "reply": (
                "I couldn't confidently categorise this yet. Please mention whether it is about attendance, "
                "missing documents, fees, On-Duty (OD), transport, hostel, lab equipment, or a college circular."
            ),
            "trace": f'TRACE: intent=UNMATCHED | rules={rules.get("version")} | backend=flask+sqlite',
            "letter_type": None,
            "status": "NEEDS_CLARIFICATION",
        }
    )


@app.post("/api/letters")
def letters():
    data = request.get_json(silent=True) or {}
    kind = str(data.get("type", "condonation"))
    reason = str(data.get("reason", "Verified academic reason"))[:500]
    date_str = str(data.get("date", "")).strip() or datetime.now().strftime("%d %B %Y")
    p = get_profile()
    risk = risk_summary(p)
    missing = "\n".join("  - " + d["label"] for d in risk["missing"]) or "  - None (all documents verified)"
    name = p["name"] or "[Student Name]"
    roll = p["roll"] or "[Roll Number]"
    branch = p["branch"] or "[Department]"
    sem = p.get("semester") or "1st Sem"

    if kind == "condonation":
        plan = (
            f"To reach the 75% autonomous threshold, I require {risk['classes_needed']} additional consecutive classes."
            if risk["attendance_below_demo_threshold"]
            else "I am currently meeting the 75% autonomous threshold and am submitting this record proactively."
        )
        body = f"""Date: {date_str}

To,
The Head of Department (ECE),
Vignan's Institute of Information Technology (Autonomous),
Duvvada, Visakhapatnam.

Subject: Request for Attendance Condonation & Exam Eligibility — {name} ({roll})

Respected Sir/Madam,

I am {name}, Roll No. {roll}, {branch} ({sem}). My current attendance is {risk['attendance']}% ({p['attended']}/{p['total']} classes). {plan}

Reason stated: {reason}.

Pending verification items:
{missing}

I understand that any condonation or examination eligibility decision is subject to the current college regulations and approval by the authorised authority.

Yours faithfully,
{name}
Roll No.: {roll}
{branch} — {sem}"""
    elif kind == "missing_docs":
        body = f"""Date: {date_str}

To,
The Admissions & Scholarship Cell / Dean (Admin),
Vignan's Institute of Information Technology (Autonomous),
Duvvada, Visakhapatnam.

Subject: Undertaking for Pending Documents Submission — {name} ({roll})

Respected Sir/Madam,

I, {name} ({roll}), {branch}, request guidance and extension to submit the following pending verification items:
{missing}

Reason: {reason}.

I undertake to submit verified copies before the official deadline (current demo penalty exposure: ₹{risk['estimated_penalty_exposure']}).

Yours faithfully,
{name}
Roll No.: {roll}"""
    elif kind == "late_fee":
        body = f"""Date: {date_str}

To,
The Controller of Examinations (Autonomous),
Vignan's Institute of Information Technology (Autonomous),
Duvvada, Visakhapatnam.

Subject: Request for Late-Fee / Penalty Slab Review — {name} ({roll})

Respected Sir/Madam,

I request a review of any late fee or penalty applicable to my account ({roll}). Current demo exposure estimate: ₹{risk['estimated_penalty_exposure']}.

Reason: {reason}.

Please advise if a waiver or grace period is available under institutional rules.

Yours faithfully,
{name}
Roll No.: {roll} ({branch})"""
    elif kind == "od_permission":
        body = f"""Date: {date_str}

To,
The Head of Department (ECE),
Vignan's Institute of Information Technology (Autonomous),
Duvvada, Visakhapatnam.

Subject: Request for On-Duty (OD) Attendance Permission — {name} ({roll})

Respected Sir/Madam,

I request On-Duty (OD) permission to participate in an academic hackathon / technical event.
Context / Event Details: {reason}.

My current attendance is {risk['attendance']}% ({p['attended']}/{p['total']} classes). I will coordinate with respective faculty to cover missed sessions and submit participation proof upon return.

Yours faithfully,
{name}
Roll No.: {roll} ({branch})"""
    else:
        body = f"""Date: {date_str}

To,
The Transport / Hostel / Lab Coordinator,
Vignan's Institute of Information Technology (Autonomous),
Duvvada, Visakhapatnam.

Subject: Formal Campus Issue Escalation — {name} ({roll})

Respected Sir/Madam,

I wish to report the following campus issue: {reason}.

Please acknowledge this request and route it to the appropriate department for SLA tracking and resolution.

Yours faithfully,
{name}
Roll No.: {roll} ({branch})"""

    return jsonify({"letter": body, "type": kind, "risk": risk})


@app.post("/api/actions")
def actions_post():
    data = request.get_json(silent=True) or {}
    message = str(data.get("message", "")).strip()[:1000]
    category = str(data.get("category", "GENERAL")).strip()[:32]
    if not message:
        return jsonify({"error": "Action message is required"}), 400
    log_action(message, category)
    return jsonify({"saved": True})


@app.get("/api/logs")
def logs_get():
    with connect_db() as db:
        rows = db.execute(
            "SELECT id, category, message, created_at FROM action_logs ORDER BY id DESC LIMIT 200"
        ).fetchall()
    return jsonify({"logs": [dict(r) for r in rows]})


@app.delete("/api/logs")
@faculty_required
def logs_clear():
    with connect_db() as db:
        db.execute("DELETE FROM action_logs")
    return jsonify({"cleared": True})


@app.get("/api/gatepasses")
def gatepasses_get():
    with connect_db() as db:
        rows = db.execute("SELECT * FROM gatepasses ORDER BY created_at DESC").fetchall()
    return jsonify({"gatepasses": [dict(r) for r in rows]})


@app.post("/api/gatepasses")
def gatepasses_post():
    data = request.get_json(silent=True) or {}
    required = ["name", "roll", "reason", "return_time"]
    if any(not str(data.get(k, "")).strip() for k in required):
        return jsonify({"error": "Name, roll, reason and return time are required"}), 400
    pid = "VIIT-GP-" + secrets.token_hex(2).upper()
    created_at = utc_now()
    values = (
        pid,
        str(data["name"])[:120],
        str(data["roll"])[:60].upper(),
        str(data["reason"])[:120],
        str(data["return_time"])[:20],
        str(data.get("notes", ""))[:500],
        "PENDING",
        created_at,
    )
    with connect_db() as db:
        db.execute(
            """INSERT INTO gatepasses(id, name, roll, reason, return_time, notes, status, created_at)
               VALUES(?, ?, ?, ?, ?, ?, ?, ?)""",
            values,
        )
    log_action(f"Requested {pid} for {values[1]} ({values[2]}) — {values[3]}", "GATE_PASS")
    return jsonify({"id": pid, "status": "PENDING", "created_at": created_at}), 201


@app.patch("/api/gatepasses/<pid>")
@faculty_required
def gatepasses_decide(pid):
    data = request.get_json(silent=True) or {}
    decision = str(data.get("decision", ""))
    if decision not in ("APPROVED", "REJECTED"):
        return jsonify({"error": "Decision must be APPROVED or REJECTED"}), 400
    with connect_db() as db:
        cur = db.execute(
            """UPDATE gatepasses SET status=?, reviewed_by=?, reviewed_at=?
               WHERE id=? AND status='PENDING'""",
            (decision, g.faculty_email, utc_now(), pid),
        )
        if cur.rowcount == 0:
            return jsonify({"error": "Pending gate pass not found"}), 404
    log_action(f"Gate pass {pid} {decision} by {g.faculty_email}", "TEACHER")
    return jsonify({"id": pid, "status": decision, "reviewed_by": g.faculty_email})


@app.post("/api/faculty/login")
def faculty_login():
    data = request.get_json(silent=True) or {}
    email = str(data.get("email", "")).strip().lower()
    pin = str(data.get("pin", ""))
    expected_email = os.getenv("FACULTY_EMAIL", "faculty@viit.edu.in").lower()
    expected_pin = os.getenv("FACULTY_PIN", "VIIT2026")
    if email != expected_email or not secrets.compare_digest(pin.encode("utf-8"), expected_pin.encode("utf-8")):
        return jsonify({"error": "Invalid faculty credentials"}), 401
    token = secrets.token_urlsafe(32)
    with connect_db() as db:
        db.execute("INSERT INTO sessions(token, email, created_at) VALUES(?, ?, ?)", (token, email, utc_now()))
    log_action(f"Faculty logged in: {email}", "TEACHER")
    return jsonify({"token": token, "email": email})


@app.post("/api/faculty/logout")
@faculty_required
def faculty_logout():
    token = request.headers.get("X-Faculty-Token", "")
    email = g.faculty_email
    with connect_db() as db:
        db.execute("DELETE FROM sessions WHERE token=?", (token,))
    log_action(f"Faculty logged out: {email}", "TEACHER")
    return jsonify({"logged_out": True})


@app.get("/api/rules")
def rules_get():
    return jsonify(get_rules())


@app.put("/api/rules")
@faculty_required
def rules_put():
    data = request.get_json(silent=True)
    if not isinstance(data, dict) or "tickets" not in data or "unsupported_policies" not in data:
        return jsonify({"error": "Invalid rules format"}), 400
    RUNTIME_RULES_PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")
    log_action(f"Faculty updated campus rules ({data.get('version', 'unknown')}): {g.faculty_email}", "TEACHER")
    return jsonify({"saved": True, "version": data.get("version", "unknown")})


@app.post("/api/sandbox/validate")
def sandbox_validate():
    data = request.get_json(silent=True) or {}
    errors = []
    try:
        attendance = float(data.get("attendance", 0))
    except (TypeError, ValueError):
        attendance = 0
    if attendance < 75:
        errors.append("Attendance is below the demo 75% threshold; verify current official eligibility rules.")
    if not data.get("id_dress"):
        errors.append("ID / dress-code undertaking is not confirmed.")
    if not data.get("anti_ragging"):
        errors.append("Anti-ragging undertaking is not confirmed.")
    if not data.get("infrastructure_clearance"):
        errors.append("Infrastructure clearance undertaking is not confirmed.")

    approved = not errors
    pass_id = ("VIIT-SBX-" + secrets.token_hex(3).upper()) if approved else None
    team_name = str(data.get("team_name", "Team"))[:120]
    lead_roll = str(data.get("lead_roll", ""))[:60].upper()
    if approved:
        log_action(f"Approved sandbox pass {pass_id} for {team_name} ({lead_roll})", "SANDBOX")
    else:
        log_action(f"Blocked sandbox pass request for {team_name} ({lead_roll}) — {len(errors)} violation(s)", "SANDBOX")
    return jsonify(
        {
            "approved": approved,
            "pass_id": pass_id,
            "errors": errors,
            "note": "Demo validation only; final approval belongs to authorised college staff.",
        }
    )


@app.post("/api/demo/reset")
@faculty_required
def demo_reset():
    with connect_db() as db:
        db.execute("DELETE FROM gatepasses")
        db.execute("DELETE FROM action_logs")
        db.execute(
            """UPDATE profile
               SET name=?, roll=?, branch=?, semester=?, attended=?, total=?, attendance=?, docs_json=?, updated_at=?
               WHERE id=1""",
            (
                DEFAULT_PROFILE_SEED["name"],
                DEFAULT_PROFILE_SEED["roll"],
                DEFAULT_PROFILE_SEED["branch"],
                DEFAULT_PROFILE_SEED["semester"],
                DEFAULT_PROFILE_SEED["attended"],
                DEFAULT_PROFILE_SEED["total"],
                DEFAULT_PROFILE_SEED["attendance"],
                json.dumps(DEFAULT_DOCS),
                utc_now(),
            ),
        )
    RUNTIME_RULES_PATH.write_text(json.dumps(DEFAULT_RULES, indent=2, ensure_ascii=False), encoding="utf-8")
    log_action(f"Reset demo database to defaults by {g.faculty_email}", "TEACHER")
    return jsonify({"reset": True})


init_db()

if __name__ == "__main__":
    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=os.getenv("FLASK_DEBUG", "0") == "1",
    )
