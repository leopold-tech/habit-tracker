<div align="center">

# ✒️ Folio Habit Journal

**An offline-first, multi-page habit ledger crafted with a Warm Analog Journal (*Paper & Ink*) aesthetic.**

[![HTML5](https://img.shields.io/badge/HTML5-Semantic-E34F26?style=for-the-badge&logo=html5&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-Custom_Properties-1572B6?style=for-the-badge&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla_ES6+-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Storage](https://img.shields.io/badge/Persistence-Offline_localStorage-2F5D50?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-B58428?style=for-the-badge)](#)

*Zero frameworks. Zero build steps. Zero tracking. Just tactile paper surfaces, fountain-pen ink accents, and instant browser-native persistence.*

</div>

---

## 📖 Overview

**Folio Habit Journal** is a lightweight, five-page static web application designed for calm, distraction-free daily habit tracking. Every view shares a single live `localStorage` state engine (`js/storage.js`), giving you multi-page clarity without requiring a backend, database server, or internet connection.

Designed around tactile **Warm Paper** (daylight) and **Evening Ink** (darkroom) themes, Folio balances analog editorial warmth with crisp tabular telemetry.

---

## ✨ Key Features

### 1. Five-Page Command Architecture
| Page | File | Purpose |
| :--- | :--- | :--- |
| **Today's Ledger** | `index.html` | Daily command center with SVG completion ring, quick-add modal (`N` shortcut), Focus Mode (hide completed), 1-line margin notes, and fast deletion. |
| **Habit Index** | `habits.html` | Full CRUD management—create, edit, pause/archive, reorder (`↑`/`↓`), or delete habits with category and schedule filters. |
| **Consistency Archive** | `calendar.html` | 52-week GitHub-style activity heatmap plus per-habit monthly calendars with click-to-edit retroactive logging. |
| **Ledger Insights** | `analytics.html` | Lightweight CSS/SVG visualizations for 7-day, 30-day, and all-time completion rates, weekday performance, category breakdowns, and current vs. longest streaks. |
| **Preferences & Backup** | `settings.html` | Flash-free Paper/Ink theme switching, Monday/Sunday week-start toggle, UI reading scale slider (`90%–125%`), and drag-and-drop JSON backup/restore. |

### 2. Flexible Habit Mechanics
* **Three Tracking Modes:**
  * **Binary:** Classic Done / Not Done check-offs.
  * **Quantitative:** Stepper counters (`−` / `+`) with custom daily targets and units (e.g., `8 glasses`, `20 pages`).
  * **Negative / Avoid:** Track habits you are resisting (e.g., *No ultra-processed snacks*).
* **Smart Custom Schedules:** Supports **Daily**, **Specific Weekdays** (e.g., Mon/Wed/Fri), and **X Times Per Week** quotas so rest days never penalize flexible routines.
* **Grace & Rest-Day Streak Engine:** Mark any day as **Rest** (`⏸`) during illness or travel to freeze and protect active streaks without breaking momentum.
* **Daily Micro-Journal Notes:** Attach concise 1-line margin notes (`✎ Note`) to any entry to capture context alongside your check-offs.
* **4-Second Undo Toast:** Instant recovery after accidental check-offs, edits, or deletions.

---

## 🗂️ Project Structure

```text
habit-journal/
├── index.html          # Today's Ledger (Dashboard, progress ring, quick-add, shortcuts)
├── habits.html         # Habit Index (Full CRUD, schedules, pause/archive, ordering)
├── calendar.html       # Consistency Archive (365-day heatmap + monthly retroactive grid)
├── analytics.html      # Ledger Insights (Completion horizons, weekday & category bars)
├── settings.html       # Preferences & Backup (Theme, week start, UI scale, JSON I/O)
├── css/
│   ├── theme.css       # Paper & Ink tokens, dark mode palette, typography & scale vars
│   └── components.css  # Sticky header, cards, modals, buttons, badges & toast shelf
└── js/
    ├── storage.js      # Centralized localStorage state, streak math, undo & JSON backup
    ├── ui.js           # Shared navigation renderer, theme sync & 4s undo toast manager
    ├── dashboard.js    # Today's Ledger logic, stepper counters & keyboard shortcuts
    ├── habits.js       # Habit CRUD editor, swatch picker, filters & list reordering
    ├── calendar.js     # Annual heatmap generator & retroactive date modal
    ├── analytics.js    # Rolling window completion rates & streak comparison engine
    └── settings.js     # Theme/scale controls, drag-and-drop JSON restore & reset
