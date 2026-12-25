import {
  loadState,
  toDateKey,
  addDays,
  getLogEntry,
  setHabitLog,
  isEntryCompleted,
  isHabitScheduledOnDate,
} from "./storage.js";
import { initHeader, showToast, escapeHtml } from "./ui.js";

const todayKey = toDateKey();
const now = new Date();
let viewYear = now.getFullYear();
let viewMonth = now.getMonth();
let selectedHabitId = null;

function renderHeatmap() {
  const state = loadState();
  const activeHabits = state.habits.filter((h) => !h.archived);
  const grid = document.getElementById("year-heatmap");

  // Start 364 days ago aligned to weekStart
  const weekStart = state.settings.weekStart ?? 1;
  let start = addDays(todayKey, -364);
  while (new Date(start + "T12:00:00").getDay() !== weekStart) {
    start = addDays(start, -1);
  }

  const cells = [];
  let cursor = start;
  while (cursor <= todayKey) {
    const scheduled = activeHabits.filter((h) =>
      isHabitScheduledOnDate(h, cursor),
    );
    let done = 0;
    scheduled.forEach((h) => {
      const entry = getLogEntry(state, cursor, h.id);
      if (isEntryCompleted(h, entry)) done += 1;
    });

    const ratio = scheduled.length > 0 ? done / scheduled.length : 0;
    let level = "";
    if (done > 0 && ratio < 0.35) level = "heat-1";
    else if (ratio >= 0.35 && ratio < 0.7) level = "heat-2";
    else if (ratio >= 0.7 && ratio < 1) level = "heat-3";
    else if (ratio >= 1 && scheduled.length > 0) level = "heat-4";

    cells.push(
      `<div class="heat-cell ${level}" title="${cursor}: ${done}/${scheduled.length} completed"></div>`,
    );
    cursor = addDays(cursor, 1);
  }

  grid.innerHTML = cells.join("");
}

function populateHabitDropdown() {
  const state = loadState();
  const select = document.getElementById("cal-habit-select");
  if (state.habits.length === 0) {
    select.innerHTML = '<option value="">No habits available</option>';
    selectedHabitId = null;
    return;
  }
  if (!selectedHabitId || !state.habits.some((h) => h.id === selectedHabitId)) {
    selectedHabitId = state.habits[0].id;
  }
  select.innerHTML = state.habits
    .map(
      (h) => `
    <option value="${h.id}" ${h.id === selectedHabitId ? "selected" : ""}>
      ${escapeHtml(h.icon)} ${escapeHtml(h.title)} ${h.archived ? "(Paused)" : ""}
    </option>
  `,
    )
    .join("");
}

function renderMonthCalendar() {
  const state = loadState();
  const weekStart = state.settings.weekStart ?? 1;
  const labels =
    weekStart === 1
      ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
      : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  document.getElementById("cal-weekdays").innerHTML = labels
    .map((l) => `<div class="weekday-head">${l}</div>`)
    .join("");

  const firstOfMonth = new Date(viewYear, viewMonth, 1, 12, 0, 0);
  document.getElementById("cal-month-label").textContent =
    firstOfMonth.toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });

  const habit = state.habits.find((h) => h.id === selectedHabitId);
  const grid = document.getElementById("cal-days-grid");

  if (!habit) {
    grid.innerHTML =
      '<div class="empty-state" style="grid-column:1/-1;">Create a habit first to view its calendar.</div>';
    return;
  }

  const leadingBlanks = (firstOfMonth.getDay() - weekStart + 7) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];

  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push('<div class="day-cell is-empty"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const isFuture = dKey > todayKey;
    const entry = getLogEntry(state, dKey, habit.id);
    const completed = isEntryCompleted(habit, entry);
    const isRest = entry?.status === "rest";
    const isSlipped = entry?.status === "slipped";

    let statusClass = "";
    let badge = "";
    if (completed) {
      statusClass = "status-completed";
      badge =
        habit.type === "quantitative" ? `${entry.value}/${habit.target}` : "✓";
    } else if (isRest) {
      statusClass = "status-rest";
      badge = "⏸ Rest";
    } else if (isSlipped) {
      statusClass = "status-slipped";
      badge = "✕";
    } else if (entry?.value > 0) {
      badge = `${entry.value}/${habit.target}`;
    }

    if (entry?.note) badge += " ✎";

    cells.push(`
      <button type="button"
        class="day-cell ${statusClass} ${isFuture ? "is-future" : ""}"
        data-date="${dKey}"
        ${isFuture ? "disabled" : ""}
        title="${entry?.note ? escapeHtml(entry.note) : dKey}">
        <span class="day-num tabular">${day}</span>
        <span class="day-badge">${escapeHtml(badge)}</span>
      </button>
    `);
  }

  grid.innerHTML = cells.join("");
}

function openRetroModal(dateKey) {
  const state = loadState();
  const habit = state.habits.find((h) => h.id === selectedHabitId);
  if (!habit) return;
  const entry = getLogEntry(state, dateKey, habit.id) || {
    status: "none",
    value: 0,
    note: "",
  };

  document.getElementById("retro-title").textContent =
    `${habit.title} — ${dateKey}`;
  document.getElementById("retro-date").value = dateKey;
  document.getElementById("retro-status").value =
    entry.status || (isEntryCompleted(habit, entry) ? "completed" : "none");
  document.getElementById("retro-value").value = entry.value || 0;
  document.getElementById("retro-note").value = entry.note || "";
  document.getElementById("retro-val-group").style.display =
    habit.type === "quantitative" ? "flex" : "none";

  document.getElementById("retro-modal").classList.add("open");
}

function closeRetroModal() {
  document.getElementById("retro-modal").classList.remove("open");
}

function initEvents() {
  document
    .getElementById("cal-habit-select")
    .addEventListener("change", (e) => {
      selectedHabitId = e.target.value;
      renderMonthCalendar();
    });

  document.getElementById("btn-prev-month").addEventListener("click", () => {
    viewMonth -= 1;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear -= 1;
    }
    renderMonthCalendar();
  });

  document.getElementById("btn-next-month").addEventListener("click", () => {
    viewMonth += 1;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear += 1;
    }
    renderMonthCalendar();
  });

  document.getElementById("cal-days-grid").addEventListener("click", (e) => {
    const cell = e.target.closest("button[data-date]");
    if (cell && !cell.disabled) {
      openRetroModal(cell.dataset.date);
    }
  });

  document
    .getElementById("btn-close-retro")
    .addEventListener("click", closeRetroModal);
  document
    .getElementById("btn-cancel-retro")
    .addEventListener("click", closeRetroModal);

  document.getElementById("retro-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const state = loadState();
    const habit = state.habits.find((h) => h.id === selectedHabitId);
    if (!habit) return;

    const dateKey = document.getElementById("retro-date").value;
    const status = document.getElementById("retro-status").value;
    let value = Number(document.getElementById("retro-value").value) || 0;
    if (
      habit.type === "quantitative" &&
      status === "completed" &&
      value < habit.target
    ) {
      value = habit.target;
    } else if (habit.type !== "quantitative") {
      value = status === "completed" ? 1 : 0;
    }
    const note = document.getElementById("retro-note").value;

    setHabitLog(dateKey, habit.id, { status, value, note });
    closeRetroModal();
    renderHeatmap();
    renderMonthCalendar();
    showToast(`Updated ${dateKey}`, {
      allowUndo: true,
      onUndo: () => {
        renderHeatmap();
        renderMonthCalendar();
      },
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeRetroModal();
  });
}

initHeader("calendar");
populateHabitDropdown();
renderHeatmap();
renderMonthCalendar();
initEvents();
