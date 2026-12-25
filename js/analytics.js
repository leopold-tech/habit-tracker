import {
  loadState,
  toDateKey,
  addDays,
  parseDateKey,
  isHabitScheduledOnDate,
  isEntryCompleted,
  calculateHabitStats,
  CATEGORIES,
} from "./storage.js";
import { initHeader, escapeHtml } from "./ui.js";

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DAY_FULL = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function computeWindowRate(state, daysBack) {
  const today = toDateKey();
  const activeHabits = state.habits.filter((h) => !h.archived);
  if (activeHabits.length === 0) return 0;

  let scheduledTotal = 0;
  let completedTotal = 0;

  for (let i = 0; i < daysBack; i += 1) {
    const dKey = addDays(today, -i);
    activeHabits.forEach((h) => {
      if (h.createdAt && dKey < h.createdAt && i > 0) return;
      if (!isHabitScheduledOnDate(h, dKey)) return;
      scheduledTotal += 1;
      const entry = state.logs?.[dKey]?.[h.id];
      if (isEntryCompleted(h, entry) || entry?.status === "rest") {
        completedTotal += 1;
      }
    });
  }

  return scheduledTotal === 0
    ? 0
    : Math.round((completedTotal / scheduledTotal) * 100);
}

function renderAnalytics() {
  const state = loadState();
  const today = toDateKey();
  const activeHabits = state.habits.filter((h) => !h.archived);

  // 1. Horizon Rates
  document.getElementById("rate-7d").textContent =
    `${computeWindowRate(state, 7)}%`;
  document.getElementById("rate-30d").textContent =
    `${computeWindowRate(state, 30)}%`;

  // All-time across all logged keys
  const logKeys = Object.keys(state.logs);
  let allSched = 0;
  let allDone = 0;
  logKeys.forEach((dKey) => {
    activeHabits.forEach((h) => {
      if (!isHabitScheduledOnDate(h, dKey)) return;
      allSched += 1;
      const entry = state.logs?.[dKey]?.[h.id];
      if (isEntryCompleted(h, entry) || entry?.status === "rest") allDone += 1;
    });
  });
  const allPct = allSched === 0 ? 0 : Math.round((allDone / allSched) * 100);
  document.getElementById("rate-all").textContent = `${allPct}%`;

  // 2. Day of Week Analysis (30-day window)
  const dowStats = Array.from({ length: 7 }, () => ({ sched: 0, done: 0 }));
  for (let i = 0; i < 30; i += 1) {
    const dKey = addDays(today, -i);
    const dow = parseDateKey(dKey).getDay();
    activeHabits.forEach((h) => {
      if (!isHabitScheduledOnDate(h, dKey)) return;
      dowStats[dow].sched += 1;
      const entry = state.logs?.[dKey]?.[h.id];
      if (isEntryCompleted(h, entry) || entry?.status === "rest")
        dowStats[dow].done += 1;
    });
  }

  const dowRates = dowStats.map((s, idx) => ({
    idx,
    pct: s.sched === 0 ? 0 : Math.round((s.done / s.sched) * 100),
  }));

  const sortedDow = [...dowRates].sort((a, b) => b.pct - a.pct);
  const best = sortedDow[0];
  const worst = sortedDow[sortedDow.length - 1];

  document.getElementById("best-dow").textContent =
    best && best.pct > 0 ? DAY_FULL[best.idx] : "—";
  document.getElementById("worst-dow-sub").textContent = worst
    ? `Lowest: ${DAY_SHORT[worst.idx]} (${worst.pct}%)`
    : "Lowest: —";

  const weekStart = state.settings.weekStart ?? 1;
  const orderedIndices = Array.from(
    { length: 7 },
    (_, i) => (weekStart + i) % 7,
  );

  document.getElementById("dow-chart").innerHTML = orderedIndices
    .map((idx) => {
      const item = dowRates[idx];
      const isBest = best && item.idx === best.idx && item.pct > 0;
      return `
      <div class="dow-col" title="${DAY_FULL[idx]}: ${item.pct}%">
        <span style="font-size:0.74rem; color:var(--ink-secondary);" class="tabular">${item.pct}%</span>
        <div class="dow-bar ${isBest ? "is-best" : ""}" style="height:${Math.max(4, item.pct)}%;"></div>
        <span style="font-size:0.78rem; font-weight:600;">${DAY_SHORT[idx]}</span>
      </div>
    `;
    })
    .join("");

  // 3. Category Breakdown
  const catContainer = document.getElementById("category-bars");
  catContainer.innerHTML = CATEGORIES.map((cat) => {
    const catHabits = activeHabits.filter((h) => h.category === cat.id);
    let sched = 0;
    let done = 0;
    for (let i = 0; i < 30; i += 1) {
      const dKey = addDays(today, -i);
      catHabits.forEach((h) => {
        if (!isHabitScheduledOnDate(h, dKey)) return;
        sched += 1;
        const entry = state.logs?.[dKey]?.[h.id];
        if (isEntryCompleted(h, entry) || entry?.status === "rest") done += 1;
      });
    }
    const pct = sched === 0 ? 0 : Math.round((done / sched) * 100);
    return `
      <div class="bar-row">
        <div class="bar-meta">
          <strong>${escapeHtml(cat.label)} (${catHabits.length})</strong>
          <span class="tabular">${pct}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${pct}%; background-color:${cat.color};"></div>
        </div>
      </div>
    `;
  }).join("");

  // 4. Current vs Longest Streaks
  const streakContainer = document.getElementById("streak-comparison-list");
  if (activeHabits.length === 0) {
    streakContainer.innerHTML =
      '<p class="page-subtitle">No active habits to analyze.</p>';
    return;
  }

  streakContainer.innerHTML = activeHabits
    .map((h) => {
      const stats = calculateHabitStats(
        h,
        state.logs,
        state.settings.weekStart,
      );
      const unit = stats.isWeeklyUnit ? "wk" : "d";
      const maxVal = Math.max(1, stats.longestStreak);
      const currWidth = Math.round((stats.currentStreak / maxVal) * 100);
      return `
      <div class="bar-row">
        <div class="bar-meta">
          <span>${escapeHtml(h.icon)} <strong>${escapeHtml(h.title)}</strong></span>
          <span class="tabular">Current: <strong>${stats.currentStreak}${unit}</strong> / Longest: ${stats.longestStreak}${unit}</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${currWidth}%; background-color:${escapeHtml(h.color || "#2f5d50")};"></div>
        </div>
      </div>
    `;
    })
    .join("");
}

initHeader("analytics");
renderAnalytics();
