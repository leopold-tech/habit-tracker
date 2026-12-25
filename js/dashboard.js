import {
  loadState,
  toDateKey,
  parseDateKey,
  saveHabit,
  deleteHabit,
  setHabitLog,
  getLogEntry,
  isHabitScheduledOnDate,
  isEntryCompleted,
  calculateHabitStats,
  updateSettings,
  CATEGORIES,
} from "./storage.js";
import {
  initHeader,
  showToast,
  escapeHtml,
  getCategoryPillClass,
} from "./ui.js";

const todayKey = toDateKey();
let activeCategory = "ALL";

function formatReadableDate(dateKey) {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function renderDashboard() {
  const state = loadState();
  const focusMode = Boolean(state.settings.focusMode);

  const focusCheckbox = document.getElementById("toggle-focus-mode");
  if (focusCheckbox) focusCheckbox.checked = focusMode;

  document.getElementById("today-date-label").textContent =
    formatReadableDate(todayKey);

  const activeHabits = state.habits
    .filter((h) => !h.archived)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const scheduledToday = activeHabits.filter((h) =>
    isHabitScheduledOnDate(h, todayKey),
  );

  let completedCount = 0;
  let highestStreak = 0;
  let activeStreakHabits = 0;

  scheduledToday.forEach((h) => {
    const entry = getLogEntry(state, todayKey, h.id);
    if (isEntryCompleted(h, entry) || entry?.status === "rest") {
      completedCount += 1;
    }
    const stats = calculateHabitStats(h, state.logs, state.settings.weekStart);
    if (stats.currentStreak > 0) activeStreakHabits += 1;
    if (stats.currentStreak > highestStreak)
      highestStreak = stats.currentStreak;
  });

  const totalScheduled = scheduledToday.length;
  const pct =
    totalScheduled === 0
      ? 0
      : Math.round((completedCount / totalScheduled) * 100);
  const circumference = 263.89;
  const offset = circumference - (pct / 100) * circumference;

  document.getElementById("progress-ring").style.strokeDashoffset =
    String(offset);
  document.getElementById("progress-percent").textContent = `${pct}%`;
  document.getElementById("progress-subtext").textContent =
    `${completedCount} of ${totalScheduled} scheduled habits complete`;
  document.getElementById("top-streak-badge").textContent =
    `Top Streak: ${highestStreak}`;
  document.getElementById("streak-summary-text").textContent =
    activeStreakHabits > 0
      ? `${activeStreakHabits} active streak${activeStreakHabits === 1 ? "" : "s"} running across your ledger.`
      : "Check off any habit today to ignite a streak.";

  const listEl = document.getElementById("today-habit-list");
  const visibleHabits = scheduledToday.filter((h) => {
    if (activeCategory !== "ALL" && h.category !== activeCategory) return false;
    if (focusMode) {
      const entry = getLogEntry(state, todayKey, h.id);
      if (isEntryCompleted(h, entry) || entry?.status === "rest") return false;
    }
    return true;
  });

  if (scheduledToday.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>Your ledger is clear</h3>
        <p>Add a daily habit or load starter templates in Settings to begin tracking.</p>
        <button type="button" class="btn btn-primary" id="empty-add-btn">+ Create First Habit</button>
      </div>
    `;
    document
      .getElementById("empty-add-btn")
      ?.addEventListener("click", () => openModal("quick-add-modal"));
    return;
  }

  if (visibleHabits.length === 0) {
    listEl.innerHTML = `
      <div class="empty-state">
        <h3>All filtered habits accounted for</h3>
        <p>Switch off Focus Mode or select "All" categories to review completed entries.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = visibleHabits
    .map((h) => {
      const entry = getLogEntry(state, todayKey, h.id);
      const completed = isEntryCompleted(h, entry);
      const isRest = entry?.status === "rest";
      const isSlipped = entry?.status === "slipped";
      const stats = calculateHabitStats(
        h,
        state.logs,
        state.settings.weekStart,
      );
      const streakUnit = stats.isWeeklyUnit ? "wk" : "d";

      let checkClass = "check-btn";
      let checkSymbol = "";
      if (isRest) {
        checkClass += " rest";
        checkSymbol = "⏸";
      } else if (isSlipped) {
        checkClass += " slipped";
        checkSymbol = "✕";
      } else if (completed) {
        checkClass += h.type === "negative" ? " avoid-checked" : " checked";
        checkSymbol = "✓";
      }

      const currentVal = Number(entry?.value) || 0;
      const quantControl =
        h.type === "quantitative"
          ? `
        <div class="stepper" aria-label="Progress counter">
          <button type="button" data-action="dec" data-id="${h.id}" title="Decrease">−</button>
          <span class="tabular">${currentVal}/${h.target} ${escapeHtml(h.unit || "")}</span>
          <button type="button" data-action="inc" data-id="${h.id}" title="Increase">+</button>
        </div>
      `
          : "";

      const typeBadge =
        h.type === "negative"
          ? '<span class="pill pill-terracotta">Avoid</span>'
          : "";

      return `
      <article class="habit-row ${completed || isRest ? "is-done" : ""}" style="--habit-color: ${escapeHtml(h.color || "#2f5d50")}">
        <div class="habit-main">
          <button type="button" class="${checkClass}" data-action="toggle" data-id="${h.id}" aria-label="Toggle ${escapeHtml(h.title)}">
            ${checkSymbol}
          </button>
          <div style="min-width:0; flex:1;">
            <h3 class="habit-title">${escapeHtml(h.icon)} ${escapeHtml(h.title)}</h3>
            <div class="habit-meta">
              <span class="pill ${getCategoryPillClass(h.category)}">${escapeHtml(h.category)}</span>
              ${typeBadge}
              <span class="tabular">🔥 ${stats.currentStreak}${streakUnit} streak</span>
              ${isRest ? '<span class="pill pill-slate">Rest Day</span>' : ""}
            </div>
            ${entry?.note ? `<div class="habit-note-preview">“${escapeHtml(entry.note)}”</div>` : ""}
          </div>
        </div>
        <div class="habit-controls">
          ${quantControl}
          <button type="button" class="btn btn-sm btn-ghost" data-action="rest" data-id="${h.id}" title="Mark Rest / Freeze Day">
            Rest
          </button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="note" data-id="${h.id}" title="Add 1-line note">
            ✎ Note
          </button>
          <button type="button" class="btn btn-sm btn-ghost" data-action="delete" data-id="${h.id}" title="Delete habit" style="color: var(--accent-terracotta);">
            🗑
          </button>
        </div>
      </article>
    `;
    })
    .join("");
}

function handleListClick(e) {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const action = btn.dataset.action;
  const habitId = btn.dataset.id;
  const state = loadState();
  const habit = state.habits.find((h) => h.id === habitId);
  if (!habit) return;

  const existing = getLogEntry(state, todayKey, habitId) || {
    status: "none",
    value: 0,
    note: "",
  };

  if (action === "toggle") {
    if (habit.type === "quantitative") {
      const done = isEntryCompleted(habit, existing);
      const nextVal = done ? 0 : habit.target;
      setHabitLog(todayKey, habitId, {
        status: done ? "none" : "completed",
        value: nextVal,
        note: existing.note,
      });
    } else {
      const wasDone = isEntryCompleted(habit, existing);
      setHabitLog(todayKey, habitId, {
        status: wasDone ? "none" : "completed",
        value: wasDone ? 0 : 1,
        note: existing.note,
      });
    }
    renderDashboard();
    showToast(`Updated "${habit.title}"`, {
      allowUndo: true,
      onUndo: renderDashboard,
    });
  } else if (action === "inc" || action === "dec") {
    const delta = action === "inc" ? 1 : -1;
    const nextVal = Math.max(0, (Number(existing.value) || 0) + delta);
    const completed = nextVal >= habit.target;
    setHabitLog(todayKey, habitId, {
      status: completed ? "completed" : "none",
      value: nextVal,
      note: existing.note,
    });
    renderDashboard();
  } else if (action === "rest") {
    const isAlreadyRest = existing.status === "rest";
    setHabitLog(todayKey, habitId, {
      status: isAlreadyRest ? "none" : "rest",
      value: 0,
      note: existing.note,
    });
    renderDashboard();
    showToast(
      isAlreadyRest
        ? "Rest mark cleared"
        : `Rest day logged for "${habit.title}"`,
      {
        allowUndo: true,
        onUndo: renderDashboard,
      },
    );
  } else if (action === "note") {
    document.getElementById("note-habit-id").value = habitId;
    document.getElementById("note-modal-title").textContent =
      `Note — ${habit.title}`;
    document.getElementById("note-status").value = existing.status || "none";
    document.getElementById("note-text").value = existing.note || "";
    openModal("note-modal");
    setTimeout(() => document.getElementById("note-text").focus(), 40);
  } else if (action === "delete") {
    const title = habit.title;
    deleteHabit(habitId);
    renderDashboard();
    showToast(`Deleted "${title}"`, {
      allowUndo: true,
      onUndo: renderDashboard,
    });
  }
}

function openModal(id) {
  document.getElementById(id)?.classList.add("open");
}

function closeAllModals() {
  document
    .querySelectorAll(".modal-backdrop.open")
    .forEach((m) => m.classList.remove("open"));
}

function initEvents() {
  document
    .getElementById("today-habit-list")
    .addEventListener("click", handleListClick);

  document.getElementById("btn-quick-add").addEventListener("click", () => {
    openModal("quick-add-modal");
    setTimeout(() => document.getElementById("qa-title").focus(), 40);
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeAllModals);
  });

  document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeAllModals();
    });
  });

  // Conditional quick-add fields
  document.getElementById("qa-type").addEventListener("change", (e) => {
    document.getElementById("qa-quant-row").style.display =
      e.target.value === "quantitative" ? "grid" : "none";
  });

  document.getElementById("qa-freq").addEventListener("change", (e) => {
    document.getElementById("qa-weekly-row").style.display =
      e.target.value === "times_per_week" ? "flex" : "none";
  });

  document.getElementById("quick-add-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cat = fd.get("category");
    const catObj = CATEGORIES.find((c) => c.id === cat);
    saveHabit({
      title: fd.get("title"),
      icon: fd.get("icon") || "✒️",
      category: cat,
      color: catObj ? catObj.color : "#2f5d50",
      type: fd.get("type"),
      target: Number(fd.get("target")) || 1,
      unit: fd.get("unit") || "",
      frequency: {
        mode: fd.get("freqMode"),
        days: [0, 1, 2, 3, 4, 5, 6],
        timesPerWeek: Number(fd.get("timesPerWeek")) || 4,
      },
    });
    e.target.reset();
    document.getElementById("qa-quant-row").style.display = "none";
    document.getElementById("qa-weekly-row").style.display = "none";
    closeAllModals();
    renderDashboard();
    showToast("Habit added to today’s ledger", {
      allowUndo: true,
      onUndo: renderDashboard,
    });
  });

  document.getElementById("note-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const habitId = document.getElementById("note-habit-id").value;
    const status = document.getElementById("note-status").value;
    const note = document.getElementById("note-text").value;
    const state = loadState();
    const habit = state.habits.find((h) => h.id === habitId);
    const existing = getLogEntry(state, todayKey, habitId) || {};
    const val =
      status === "completed"
        ? Math.max(Number(existing.value) || 0, habit?.target || 1)
        : Number(existing.value) || 0;
    setHabitLog(todayKey, habitId, { status, value: val, note });
    closeAllModals();
    renderDashboard();
    showToast("Margin note saved", {
      allowUndo: true,
      onUndo: renderDashboard,
    });
  });

  document
    .getElementById("category-filter-bar")
    .addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-cat]");
      if (!btn) return;
      activeCategory = btn.dataset.cat;
      document.querySelectorAll("#category-filter-bar button").forEach((b) => {
        b.classList.toggle("btn-primary", b.dataset.cat === activeCategory);
      });
      renderDashboard();
    });

  document
    .getElementById("toggle-focus-mode")
    .addEventListener("change", (e) => {
      updateSettings({ focusMode: e.target.checked });
      renderDashboard();
    });

  // Keyboard shortcuts: N for new habit, Escape to close modal
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllModals();
      return;
    }
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key.toLowerCase() === "n") {
      e.preventDefault();
      openModal("quick-add-modal");
      setTimeout(() => document.getElementById("qa-title").focus(), 40);
    }
  });
}

initHeader("today");
initEvents();
renderDashboard();
