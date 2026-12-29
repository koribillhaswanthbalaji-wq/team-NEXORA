# CampusCopilot AI — Team Nexora (VIIT Duvvada)

A full-stack educational hackathon platform built for **Vignan's Institute of Information Technology (Autonomous), Duvvada, Visakhapatnam** (1st Year B.Tech ECE — Track 02).

It pairs a modern, zero-build HTML/CSS/JS frontend with a **Flask + SQLite REST API** (`app.py`), and automatically falls back to offline `localStorage` mode if opened directly as a static file.

## Features
- **Preventive Risk Radar**: Tracks attendance with an exact VR23 75% recovery/buffer calculator, detects missing documents (live SVG readiness ring), and estimates penalty exposure in ₹.
- **Grounded Multilingual AI Assistant**: Answers in **Student (Tenglish)**, **Parent Bridge (Telugu)**, or **Staff Ticket View** anchored to `rules.json`, with voice input/output and strict guardrail abstention (`ABSTAIN_AND_ESCALATE`).
- **Action Studio (Info-to-Action)**: Pre-fills printable formal applications — HOD Condonation, Missing Docs Undertaking, Late-Fee Waiver, On-Duty (OD) Permission, and Campus Escalation Memos.
- **HackSandbox Rule Engine**: Server-validated eligibility checks against autonomous attendance/safety rules with printable demo verification pass badges.
- **Digital Gate Pass Workflow**: Persisted in SQLite, synced with the student profile, and routed to the Faculty Portal approval queue.
- **Teammate Finder**: Filter peers by skill or publish a live profile during a hackathon.
- **Persistent Audit Log**: Backed by SQLite (`action_logs` table) with category filters, search, and CSV export.
- **Faculty Governance Portal**: Authenticated session tokens (`X-Faculty-Token`), gate pass approvals, live blocked-policy guardrails, `rules.json` editor/import/export, and one-click demo database reset.

## Quick Start (Full-Stack Flask + SQLite)
```powershell
cd C:\Users\VIGNAN\.gemini\antigravity\scratch\campuscopilot-ai
py -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```
Then open **http://127.0.0.1:5000** in Chrome or Edge. The header badge will show **`API: SQLite Live`**.

### Optional Environment Variables
```powershell
$env:FACULTY_EMAIL = "faculty@viit.edu.in"   # default
$env:FACULTY_PIN   = "VIIT2026"              # default (demo only)
$env:PORT          = "5000"                  # default
$env:FLASK_DEBUG   = "0"                     # set to 1 for local dev reload
```

> **Offline Fallback**: Double-clicking `index.html` without running Flask still works cleanly in **`Offline Demo Mode`** using `localStorage`.

## API Endpoints
| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & SQLite status check |
| `GET` / `PUT` | `/api/profile` | Public | Read / update student profile & docs |
| `POST` | `/api/agent` | Public | Grounded rule engine + guardrails |
| `POST` | `/api/letters` | Public | Generate formal VIIT application |
| `POST` | `/api/actions` | Public | Record an approved action in audit log |
| `GET` | `/api/logs` | Public | Fetch recent SQLite audit logs |
| `DELETE` | `/api/logs` | Faculty | Clear audit logs |
| `GET` / `POST` | `/api/gatepasses` | Public | List / create gate pass requests |
| `PATCH` | `/api/gatepasses/<id>` | Faculty | Approve / reject pending gate pass |
| `POST` | `/api/sandbox/validate` | Public | Validate HackSandbox rules & issue pass ID |
| `GET` | `/api/rules` | Public | Fetch active `rules.json` |
| `PUT` | `/api/rules` | Faculty | Persist updated `rules.json` |
| `POST` | `/api/faculty/login` | Public | Issue SQLite-backed session token |
| `POST` | `/api/faculty/logout` | Faculty | Revoke session token |
| `POST` | `/api/demo/reset` | Faculty | Reset SQLite DB & `rules.json` to defaults |

## Architecture
```text
campuscopilot-ai/
├── app.py             # Flask REST API, SQLite DB, explicit static allowlist
├── requirements.txt   # Python dependencies (Flask)
├── campus_copilot.db  # Auto-created SQLite database (profile, gatepasses, action_logs, sessions)
├── rules.json         # Grounded campus rules & blocked policies
├── index.html         # Semantic 8-tab frontend & print letterhead
├── styles.css         # Responsive dark/light theme & print stylesheet
├── app.js             # API client with automatic offline localStorage fallback
└── README.md          # Setup, API reference, and hackathon demo guide
```

> **Security Note**: Faculty credentials default to demo values (`faculty@viit.edu.in` / `VIIT2026`) and are validated server-side with `secrets.compare_digest` + SQLite session tokens (`X-Faculty-Token`). Static serving uses an explicit allowlist so `campus_copilot.db`, `app.py`, and `.venv` are never exposed over HTTP. For production deployment, move secrets to a vault/env config, add HTTPS, password hashing per faculty user, and CSRF/rate limiting.
