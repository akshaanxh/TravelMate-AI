<div align="center">

# ✈️ TripMate AI (`TravelMate-AI`)

**A Multi-Agent AI Travel Planner powered by LangGraph, Model Context Protocol (MCP), Supervisor Routing, Input Guardrails, and Human-in-the-Loop (HITL) Approval**

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.136-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![LangGraph](https://img.shields.io/badge/LangGraph-1.2-1C3C3C?style=for-the-badge&logo=langchain&logoColor=white)](https://langchain-ai.github.io/langgraph/)
[![Groq](https://img.shields.io/badge/Groq-Llama%203.3%2070B-F55036?style=for-the-badge)](https://groq.com/)
[![MCP](https://img.shields.io/badge/MCP-Model%20Context%20Protocol-6E40C9?style=for-the-badge)](https://modelcontextprotocol.io/)
[![Docker](https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)
[![License](https://img.shields.io/badge/License-See%20LICENSE-lightgrey?style=for-the-badge)](LICENSE)

<br />

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/akshaanxh/TravelMate-AI)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-travelmate--ai--ug6c.onrender.com-FF4D29?style=for-the-badge)](https://travelmate-ai-ug6c.onrender.com/)

</div>

---

## 🌐 Live App

Try **TripMate AI** live on Render: **https://travelmate-ai-ug6c.onrender.com/**

---

## 🌟 Overview

**TripMate AI** is an end-to-end, production-ready multi-agent travel planning application. Rather than relying on a single monolithic prompt, it orchestrates specialized AI agents through a **LangGraph `StateGraph`** backed by **MCP (Model Context Protocol)** tools, **PostgreSQL checkpointing**, and an interactive **FastAPI** web interface.

Users enter a natural-language travel request (e.g., *"Plan a complete 7-day Japan trip from Bangladesh under 2 lakhs"*), watch the **Supervisor Agent** validate and route the request to only the relevant specialists, review the **draft itinerary** at a **Human-in-the-Loop** pause point, and either approve or request revisions before generating a polished, downloadable PDF travel plan.

---

## ✨ Key Features

- **🛡️ Input Guardrail** — Automatically screens incoming prompts to ensure they are travel-related and safe, gracefully blocking off-topic or harmful requests.
- **🧠 Dynamic Supervisor Routing** — Extracts structured trip constraints (`destination`, `origin`, `duration`, `budget`, `travel_style`, `special_preferences`) and selects only the specialist agents required for the query.
- **🔌 Multi-Server MCP Integration** — Connects to three independent MCP servers via `langchain-mcp-adapters`:
  - **Tavily MCP** (`streamable_http`) for live hotel & destination web search (formatted into clean Markdown, with DuckDuckGo fallback).
  - **AviationStack MCP** (`stdio` via `uvx`) for airport and airline data (with built-in mock fallback).
  - **Custom Weather MCP** (`stdio`, `custom_weather_mcp_server.py`) using **Open-Meteo** for real-time weather and hourly forecasts (no API key required).
- **🔁 Iterative Human-in-the-Loop (HITL) Approval** — Pauses graph execution using LangGraph `interrupt()` so the user can review the draft itinerary and request up to **3 revisions** (`itinerary_agent` ⇄ `human_approval`) before finalizing, with a one-click **Restart With Finalised Prompt** flow after completion.
- **🤖 Automatic Groq Model Resolution** — Queries `/v1/models` at startup to select the best accessible chat model for your `GROQ_API_KEY` (or uses `GROQ_MODEL` if set), with context clipping to stay within free-tier TPM limits.
- **💾 Persistent State Checkpointing** — Uses `PostgresSaver` (`langgraph-checkpoint-postgres`) when `DATABASE_URL` is provided, and automatically falls back to `MemorySaver` for local development.
- **🎨 Swiss-Editorial Flight-Dispatch UI** — Dual Light/Dark theme (`Syne` + `JetBrains Mono` + `Plus Jakarta Sans`), live 4-step pipeline telemetry, Supervisor Manifest with extracted `trip_constraints` pills, specialist breakdown tabs (`Full Plan`, `Flights`, `Hotels`, `Weather`, `Budget`), and branded **Editorial PDF Dossier** export (`html2pdf.js`).

---

## 🏗️ Architecture

```mermaid
flowchart TD
    U[User Query via FastAPI UI] --> S[Supervisor Agent<br/>Guardrail + Constraint Extraction + Routing]
    S -->|Blocked| GB[Guardrail Blocked]
    GB --> END1([Return Rejection])

    S -->|Allowed| R{Dynamic Agent Router}
    R --> F[✈️ Flight Agent<br/>AviationStack MCP]
    R --> H[🏨 Hotel Agent<br/>Tavily MCP / DDG]
    R --> W[🌦️ Weather Agent<br/>Open-Meteo MCP]
    R --> B[💰 Budget Agent<br/>Feasibility & Cost Analysis]

    F --> I[🗓️ Itinerary Agent<br/>Draft Synthesis]
    H --> I
    W --> I
    B --> I

    I --> HITL[👤 Human Approval<br/>LangGraph interrupt]
    HITL -->|Revise, up to 3x| I
    HITL -->|Approve or Max Revisions| FA[✨ Final Agent<br/>7-Section Polished Plan]
    FA --> END2([Return Final Plan & PDF Dossier])
```

---

## 📁 Project Structure

```text
TravelMate-AI/
├── app.py                         # FastAPI server, routes, and static/template mounting
├── backend.py                     # LangGraph StateGraph, supervisor, agents, HITL & checkpointer
├── mcp_client.py                  # MultiServerMCPClient setup & fallbacks (Tavily, AviationStack, Weather)
├── custom_weather_mcp_server.py   # Custom FastMCP stdio server powered by Open-Meteo APIs
├── templates/
│   └── index.html                 # Web UI layout (planner, workflow chips, HITL review, PDF export)
├── static/
│   ├── script.js                  # Frontend state management, API calls, Markdown & PDF rendering
│   └── style.css                  # Responsive glassmorphic styling
├── Dockerfile                     # Container image (python:3.11-slim, port 8000)
├── render.yaml                    # Render Blueprint (Docker web service + free PostgreSQL)
├── requirements.txt               # Pinned Python dependencies
├── demo.excalidraw                # Architecture diagram source
└── LICENSE                        # Repository license
```

---

## ⚙️ Environment Variables

Create a `.env` file in the project root (never commit `.env` to Git):

| Variable | Required | Description |
| :--- | :---: | :--- |
| `GROQ_API_KEY` | **Yes** | Groq API key (auto-detects best accessible chat model via `/v1/models`) |
| `GROQ_MODEL` | Optional | Override the auto-detected Groq model ID |
| `DATABASE_URL` | Optional | PostgreSQL connection string for persistent LangGraph checkpoints (falls back to in-memory `MemorySaver` if omitted) |
| `TAVILY_API_KEY` | Optional | Tavily API key for live hotel search (falls back to DuckDuckGo if omitted) |
| `AVIATION_STACK_API_KEY` | Optional | AviationStack API key for live airport/airline MCP data (also accepts `AVIATIONSTACK_API_KEY`; falls back to mock data if omitted) |
| `OPENWEATHER_API_KEY` | Optional | Passed to the weather MCP subprocess environment if needed (the included Open-Meteo server works without a key) |

Example `.env`:

```env
GROQ_API_KEY=gsk_your_groq_api_key
DATABASE_URL=postgresql://user:password@host:5432/dbname?sslmode=require
TAVILY_API_KEY=tvly_your_tavily_key
AVIATION_STACK_API_KEY=your_aviationstack_key
```

---

## 🚀 Local Quick Start

### Option 1: Python Virtual Environment

1. **Clone the repository**

```bash
git clone https://github.com/akshaanxh/TravelMate-AI.git
cd TravelMate-AI
```

2. **Create and activate a virtual environment**

```powershell
# Windows (PowerShell)
python -m venv .venv
.venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
python3 -m venv .venv
source .venv/bin/activate
```

3. **Install dependencies**

```bash
pip install -r requirements.txt
```

4. **Configure `.env`** with at least `GROQ_API_KEY`.

5. **Start the server**

```bash
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

6. Open **http://127.0.0.1:8000** in your browser.

---

### Option 2: Docker

```bash
docker build -t tripmate-ai .
docker run -p 8000:8000 --env-file .env tripmate-ai
```

Then visit **http://localhost:8000**.

---

## 🔌 API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | Serves the TripMate AI web interface |
| `GET` | `/health` | Health check returning service status and enabled features |
| `POST` | `/api/travel` | Starts a travel planning run; returns draft itinerary and `thread_id` |
| `POST` | `/api/travel/approve` | Resumes a paused `thread_id` with approval or revision feedback |

<details>
<summary>Example Request & Response Payloads</summary>

**`POST /api/travel`**
```json
{
  "message": "Plan a 5-day Dubai trip from Dhaka with flights, hotels and sightseeing.",
  "thread_id": null
}
```

**`POST /api/travel/approve`**
```json
{
  "thread_id": "user_a1b2c3d4...",
  "approved": false,
  "feedback": "Reduce hotel budget and add a free afternoon for shopping."
}
```

</details>

---

## 🌐 Hosting & Deployment

TripMate AI includes a production `Dockerfile` exposing port `8000` (`uvicorn app:app --host 0.0.0.0 --port 8000`), making it easy to deploy on any container-friendly platform:

- **Render (1-Click Blueprint):** Includes [`render.yaml`](render.yaml) to provision the Docker Web Service (`travelmate-ai`) and managed PostgreSQL (`travelmate-db`) automatically — click **Deploy to Render** above or connect `akshaanxh/TravelMate-AI` as a Blueprint.
- **Railway** / **Fly.io** / **Google Cloud Run** (Docker deploy with `GROQ_API_KEY` set in environment secrets)
- **Hugging Face Spaces** (Docker Space on port `7860` or `8000` via `app_port: 8000` in Space metadata)

> **Note:** Because `backend.py` validates `GROQ_API_KEY` at import time, make sure `GROQ_API_KEY` is configured in your hosting provider's environment variables before starting the container.

---

## 📄 License

Distributed under the terms specified in the [`LICENSE`](LICENSE) file.
