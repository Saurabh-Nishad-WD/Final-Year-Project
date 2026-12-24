# SENTINEL AI — Agentic Cybersecurity SOC Assistant

A complete, interactive **Agentic AI Cybersecurity SOC Assistant** web application built with **React 19 + Vite**. Designed for Final Year Project demonstrations with zero backend setup required — runs 100% locally using simulated SIEM/EDR/NDR telemetry and a deterministic 4-agent orchestration engine (with optional live OpenAI-compatible LLM integration in Settings).

## Run Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Key Features

- **Dashboard Overview** — Dynamic KPIs, interactive dual-series SVG Threat Activity chart (`24H` / `7D` / `30D` with hover tooltips), System Health posture, clickable Recent Alerts, AI Agent status strip, Quick AI prompt chips, and live Agent Decision Stream.
- **Multi-Agent Investigation Drawer** — Click any alert and hit **Run AI Investigation** to watch **Detection & Triage → Threat Intel → Correlation & Forensics → Response & Containment** execute step-by-step with tool calls, raw SIEM JSON logs, IOC block buttons, and **Human-in-the-Loop (HITL)** Approve/Decline containment safeguards.
- **Live Attack Simulator** — Click **Simulate Attack** to inject realistic scenarios (Ransomware VSS Wipe, Spearphishing Macro C2, AD Kerberoasting, DB Exfiltration) and trigger autonomous triage live during a presentation.
- **Alerts Triage Queue** — Search, severity/status filters, sorting, multi-select bulk actions (Acknowledge, Resolve, Investigate).
- **Incidents Case Management** — Multi-alert correlated campaigns, status lifecycle, interactive kill-chain timeline, one-click host isolation/release, analyst notes, and Create Incident modal.
- **Threat Intel & MITRE ATT&CK Matrix** — Searchable IOC feed (IP/Domain/Hash) with live firewall blocklist toggles, add custom IOC form, and interactive MITRE ATT&CK technique heatmap linking directly to alerts.
- **AI Agents Fleet Console** — Visual 4-stage pipeline diagram, registered tools, live performance metrics, per-agent autonomy switches (`Auto` / `HITL` / `Paused`), and full execution trace log.
- **Sentinel AI SOC Copilot (Full Page + Slide-Over Drawer)** — Natural language assistant grounded directly in live React state (`Summarize critical alerts`, `Investigate ALT-1048`, `What should I contain first?`, `Check FIN-WS-042`, `Show MITRE tactics`), showing agent tool traces and inline action buttons.
- **SOC Reports Generator** — Auto-compiled Executive Briefing, MITRE Audit, and AI Agent Audit Trail with working **Print / Save PDF**, **Download Markdown (`.md`)**, and **Export JSON**.
- **Global `Ctrl+K` Command Palette & Notifications** — Search alerts, incidents, run actions, or jump straight to the AI Copilot from anywhere.
- **Settings & Persistence** — State persists in browser `localStorage`; includes HITL toggles, auto-simulation toggle, analyst profile, optional OpenAI-compatible API endpoint config, and **Reset Demo Data**.

## Suggested 3-Minute Teacher Demo Script

1. **Overview** — Open the Dashboard; explain the 4 KPIs, hover over the **Threat Activity** chart, and switch `Last 24 Hours` → `Last 7 Days`.
2. **Live Attack + Multi-Agent Pipeline** — Click **Simulate Attack** → launch **Ransomware Staging (VSS Delete)**. Watch the 4 AI agents investigate step-by-step inside the drawer, then click **Approve** on the Human-in-the-Loop containment actions to block the IP and isolate `DB-PROD-03`.
3. **AI Copilot** — Click **Ask AI** (or `SOC Copilot` tab) and ask *"Summarize critical alerts"* or *"What should I contain first?"* to show tool-grounded natural language responses with action buttons.
4. **Threat Intel & MITRE Matrix** — Open **Threat Intel**, click a highlighted MITRE cell (e.g., `T1110.001` or `T1490`) to jump directly to matching alerts.
5. **Reports & Export** — Open **Reports** and click **Print / Save PDF** or **Download .MD** to show automated executive reporting.

## Note on Simulation Mode

To ensure reliable, zero-setup offline execution during academic demos, telemetry ingestion, threat-feed lookups, firewall blocking, and host isolation are **simulated in client-side state**. No real networks, endpoints, or external systems are modified. An optional OpenAI-compatible API configuration is available under **Settings** and falls back cleanly to the built-in local agent engine when offline or unconfigured.
