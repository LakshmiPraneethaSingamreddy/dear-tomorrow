# dear tomorrow.

> **What you've done. What you still mean to do.**

A little memory assistant for everyday life.

**dear tomorrow.** is a personal memory assistant that helps you remember both the things you've promised to do and the things you've already done. Capture everyday thoughts in natural language, let AI organize them into structured memories, and build a personal history you can revisit whenever you need it.

## The Problem

We make small promises every day.

"I'll send Honey my portfolio tomorrow."

"I watered the plants yesterday."

"I need to return that book to Sarah."

Some commitments are easy to forget, while completed activities gradually disappear from memory. Traditional to-do lists focus primarily on what is yet to be done, leaving little room for remembering what has already happened.

**dear tomorrow.** brings both sides together in one place.

## Features

### 1. Promises — Remember what you intend to do

Keep track of commitments, tasks, and things you have promised yourself or others.

- Create and manage promises.
- Associate promises with people.
- Add due dates and notes.
- Mark promises as completed, reopen them, or cancel them.
- Keep a record of your commitments.

### 2. Last Done — Remember what you've already done

Maintain a personal history of everyday activities.

- Record completed activities.
- Store the date an activity happened.
- Add notes and context.
- Define recurring activities.
- Keep individual records of completed activities.

### 3. AI-Powered Natural Language Capture

Instead of filling out forms, simply describe something in your own words.

For example:

"I promised Honey I'd send my portfolio website tomorrow."

The AI interprets the sentence and extracts:

- Memory type: Promise
- Title: Send Portfolio Website
- Person: Honey
- Due date: Tomorrow

The app presents the interpretation for review before saving it.

**AI capture principles:**
- Preserves the original sentence.
- Does not invent missing dates, people, or recurrence.
- Uses the supplied local date and timezone to interpret relative dates.
- Requests clarification when the intent is genuinely unclear.
- Never saves a memory without user confirmation.

### 4. Personal Memory History

Store structured memories in a database so they remain available across sessions and browser refreshes.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, TypeScript, Vite |
| Styling | Tailwind CSS 4 |
| Icons | Lucide React |
| Backend | Python, FastAPI |
| Database | SQLite (local development) |
| ORM | SQLAlchemy |
| Validation | Pydantic |
| AI | OpenAI API, Structured Outputs |
| API communication | REST API, Fetch |

## Architecture

```text
                  USER
                    |
                    v
          React + TypeScript
             (Frontend)
                    |
                    v
             FastAPI REST API
                    |
          +---------+---------+
          |                   |
          v                   v
    AI Capture Service    CRUD Routes
          |                   |
          v                   v
      OpenAI API          SQLAlchemy
                              |
                              v
                         SQLite DB
```

The AI capture service interprets natural-language input and returns structured data. The user reviews the result before the frontend sends it to the backend for persistence.

## Project Structure

```text
dear-tomorrow/
|
├── frontend/
│   ├── src/
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── package.json
│   └── ...
│
├── backend/
│   ├── app/
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── database.py
│   │   └── main.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env
│
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js and npm
- An OpenAI API key

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/dear-tomorrow.git
cd dear-tomorrow
```

### 2. Set up the backend

Create and activate a virtual environment from the project root.

**Windows PowerShell:**

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install dependencies:

```powershell
pip install -r backend/requirements.txt
```

Create `backend/.env`:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=gpt-4o-mini
```

Start the backend:

```powershell
cd backend
uvicorn app.main:app --reload
```

The API will be available at:

- API: http://127.0.0.1:8000
- API documentation: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/health

### 3. Set up the frontend

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://127.0.0.1:8000
```

Start the frontend:

```bash
npm run dev
```

Open the local URL displayed by Vite in your terminal.

## API Endpoints

### Promises

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/promises/` | Create a promise |
| GET | `/api/promises/` | Retrieve promises |
| GET | `/api/promises/{id}` | Retrieve a specific promise |
| PATCH | `/api/promises/{id}` | Update a promise |
| DELETE | `/api/promises/{id}` | Delete a promise |

### Activities

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/activities/` | Create an activity |
| GET | `/api/activities/` | Retrieve activities |
| GET | `/api/activities/{id}` | Retrieve a specific activity |
| PATCH | `/api/activities/{id}` | Update an activity |
| DELETE | `/api/activities/{id}` | Delete an activity |

### AI Capture

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/capture/interpret` | Interpret natural-language input |

Interactive API documentation is available through FastAPI Swagger UI at `/docs`.

## AI Development and Design Acknowledgements

This project was developed with the assistance of AI-powered development tools.

**Figma**
- Used for UI/UX design and prototyping.
- Assisted in generating the initial React frontend.
- Helped establish the visual direction, layouts, and component design.

**ChatGPT**
- Used during product ideation and feature planning.
- Assisted with application architecture and technical implementation.
- Helped develop and refine the natural-language AI capture workflow.
- Supported debugging, code review, documentation, and development decisions.

**OpenAI API**
- Powers the natural-language interpretation feature within the application.
- Converts everyday sentences into structured memory proposals using structured outputs.

These tools supported the development process, with implementation decisions, integration, testing, and refinement carried out throughout the project.

## Future Improvements

- **Smart Search & Filters:** Search memories by keywords, people, dates, and original text.
- **Speech-to-Text Capture:** Record thoughts naturally using voice and automatically convert speech into structured memories.
- **Multiple AI Model Support:** Integrate additional AI models and providers, allowing flexibility in natural-language understanding, extraction, and memory organization.
- **AI-Powered Memory Insights:** Discover patterns, recurring activities, forgotten commitments, and useful reminders from personal history.
- **Smarter Recurrence Management:** Improve recurring activity tracking, scheduling, and completion history.
- **Personalized AI Assistant:** Enable conversational queries such as "When was the last time I cleaned my refrigerator?" or "What promises have I made to Honey?"
- **User Accounts & Privacy:** Add authentication and secure, private memory storage for multiple users.
- **Production Infrastructure:** Deploy with persistent database storage, backups, and scalable hosting.
- **Calendar & Reminder Integrations:** Connect commitments with calendars and notification services.

## Our Philosophy

Not everything worth remembering is a task.

Sometimes it's a promise you made to someone. Sometimes it's something small you accomplished on an ordinary Tuesday. And sometimes, remembering that you already did something is just as valuable as remembering what you still need to do.

**dear tomorrow.** gives those moments a place to live.

*What you've done. What you still mean to do.*