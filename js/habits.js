import {
  loadState,
  saveHabit,
  deleteHabit,
  toggleArchiveHabit,
  reorderHabits,
  calculateHabitStats,
} from "./storage.js";
import {
  initHeader,
  showToast,
  escapeHtml,
  getCategoryPillClass,
} from "./ui.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describeSchedule(freq) {
  if (!freq || freq.mode === "daily") return "Every day";
  if (freq.mode === "times_per_week") return `${freq.timesPerWeek}× per week`;
  if (freq.mode === "weekdays") {
    const days = (freq.days || []).map((d) => DAY_NAMES[d]);
    return days.length ? days.join(", ") : "No days selected";
  }
  return "Daily";
}

function renderList() {
  const state = loadState();
  const catFilter = document.getElementById("filter-category").value;
  const freqFilter = document.getElementById("filter-frequency").value;
  const statusFilter = document.getElementById("filter-status").value;

  const sorted = [...state.habits].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0),
  );

  const filtered = sorted.filter((h) => {
    if (statusFilter === "active" && h.archived) return false;
    if (statusFilter === "archived" && !h.archived) return false;
    if (catFilter !== "ALL" && h.category !== catFilter) return false;
    if (freqFilter !== "ALL" && (h.frequency?.mode || "daily") !== freqFilter)
      return false;
    return true;
  });

  const container = document.getElementById("manage-habit-list");
  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>No matching habits</h3>
        <p>Adjust your filters or create a new habit entry to populate your index.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map((h, idx) => {
      const stats = calculateHabitStats(
        h,
        state.logs,
        state.settings.weekStart,
      );
      const typeLabel =
        h.type === "quantitative"
          ? `Target: ${h.target} ${h.unit || ""}`
          : h.type === "negative"
            ? "Avoid habit"
            : "Binary check";

      return `
      <article class="manage-item ${h.archived ? "is-archived" : ""}" data-id="${h.id}" style="--habit-color: ${escapeHtml(h.color || "#2f5d50")}">
        <div style="flex:1; min-width:220px;">
          <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.35rem;">
            <strong style="font-size:1.05rem;">${escapeHtml(h.icon)} ${escapeHtml(h.title)}</strong>
            ${h.archived ? '<span class="pill">Paused</span>' : ""}
          </div>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; font-size:0.83rem; color:var(--ink-secondary);">
            <span class="pill ${getCategoryPillClass(h.category)}">${escapeHtml(h.category)}</span>
            <span class="pill">${escapeHtml(describeSchedule(h.frequency))}</span>
            <span class="pill">${escapeHtml(typeLabel)}</span>
            <span class="tabular">Total: ${stats.totalCompletions} • Best: ${stats.longestStreak}${stats.isWeeklyUnit ? "wk" : "d"}</span>
          </div>
        </div>
        <div style="display:flex; gap:0.35rem; align-items:center; flex-wrap:wrap;">
          <button type="button" class="btn btn-sm btn-ghost" data-act="up" data-id="${h.id}" ${idx === 0 ? "disabled" : ""} title="Move up">↑</button>
          <button type="button" class="btn btn-sm btn-ghost" data-act="down" data-id="${h.id}" ${idx === filtered.length - 1 ? "disabled" : ""} title="Move down">↓</button>
          <button type="button" class="btn btn-sm" data-act="edit" data-id="${h.id}">Edit</button>
          <button type="button" class="btn btn-sm" data-act="archive" data-id="${h.id}">${h.archived ? "Resume" : "Pause"}</button>
          <button type="button" class="btn btn-sm btn-danger" data-act="delete" data-id="${h.id}">Delete</button>
        </div>
      </article>
    `;
    })
    .join("");
}

function syncEditorConditionalFields() {
  const type = document.getElementById("ed-type").value;
  document.getElementById("ed-quant-group").style.display =
    type === "quantitative" ? "grid" : "none";

  const mode = document.getElementById("ed-freq-mode").value;
  document.getElementById("ed-weekdays-group").style.display =
    mode === "weekdays" ? "flex" : "none";
  document.getElementById("ed-times-group").style.display =
    mode === "times_per_week" ? "flex" : "none";
}

function setSelectedSwatch(color) {
  document.getElementById("ed-color").value = color;
  document.querySelectorAll(".swatch-btn").forEach((btn) => {
    btn.classList.toggle(
      "selected",
      btn.dataset.color.toLowerCase() === color.toLowerCase(),
    );
  });
}

function openEditor(habit = null) {
  document.getElementById("editor-title").textContent = habit
    ? "Edit Habit"
    : "New Habit";
  document.getElementById("ed-id").value = habit ? habit.id : "";
  document.getElementById("ed-title").value = habit ? habit.title : "";
  document.getElementById("ed-icon").value = habit ? habit.icon : "✒️";
  document.getElementById("ed-category").value = habit
    ? habit.category
    : "Health";
  setSelectedSwatch(habit?.color || "#2f5d50");
  document.getElementById("ed-type").value = habit ? habit.type : "binary";
  document.getElementById("ed-target").value = habit ? habit.target : 10;
  document.getElementById("ed-unit").value = habit ? habit.unit : "";

  const mode = habit?.frequency?.mode || "daily";
  document.getElementById("ed-freq-mode").value = mode;
  document.getElementById("ed-times").value =
    habit?.frequency?.timesPerWeek || 3;

  const activeDays = new Set(habit?.frequency?.days || [1, 2, 3, 4, 5]);
  document.querySelectorAll('input[name="ed-day"]').forEach((cb) => {
    cb.checked = activeDays.has(Number(cb.value));
  });

  syncEditorConditionalFields();
  document.getElementById("habit-editor-modal").classList.add("open");
  setTimeout(() => document.getElementById("ed-title").focus(), 40);
}

function closeEditor() {
  document.getElementById("habit-editor-modal").classList.remove("open");
}

function initEvents() {
  ["filter-category", "filter-frequency", "filter-status"].forEach((id) => {
    document.getElementById(id).addEventListener("change", renderList);
  });

  document
    .getElementById("btn-new-habit")
    .addEventListener("click", () => openEditor(null));
  document
    .getElementById("btn-close-editor")
    .addEventListener("click", closeEditor);
  document
    .getElementById("btn-cancel-editor")
    .addEventListener("click", closeEditor);

  document
    .getElementById("ed-type")
    .addEventListener("change", syncEditorConditionalFields);
  document
    .getElementById("ed-freq-mode")
    .addEventListener("change", syncEditorConditionalFields);

  document.getElementById("swatch-row").addEventListener("click", (e) => {
    const btn = e.target.closest(".swatch-btn");
    if (btn) setSelectedSwatch(btn.dataset.color);
  });

  document
    .getElementById("habit-editor-form")
    .addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("ed-id").value || null;
      const mode = document.getElementById("ed-freq-mode").value;
      const selectedDays = Array.from(
        document.querySelectorAll('input[name="ed-day"]:checked'),
      ).map((cb) => Number(cb.value));

      saveHabit({
        id,
        title: document.getElementById("ed-title").value,
        icon: document.getElementById("ed-icon").value || "✒️",
        category: document.getElementById("ed-category").value,
        color: document.getElementById("ed-color").value,
        type: document.getElementById("ed-type").value,
        target: Number(document.getElementById("ed-target").value) || 1,
        unit: document.getElementById("ed-unit").value,
        frequency: {
          mode,
          days:
            mode === "weekdays"
              ? selectedDays.length
                ? selectedDays
                : [1]
              : [0, 1, 2, 3, 4, 5, 6],
          timesPerWeek: Number(document.getElementById("ed-times").value) || 3,
        },
      });

      closeEditor();
      renderList();
      showToast(id ? "Habit updated" : "Habit created", {
        allowUndo: true,
        onUndo: renderList,
      });
    });

  document
    .getElementById("manage-habit-list")
    .addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-act]");
      if (!btn) return;
      const act = btn.dataset.act;
      const id = btn.dataset.id;
      const state = loadState();
      const sorted = [...state.habits].sort(
        (a, b) => (a.order ?? 0) - (b.order ?? 0),
      );
      const idx = sorted.findIndex((h) => h.id === id);
      if (idx === -1) return;

      if (act === "edit") {
        openEditor(sorted[idx]);
      } else if (act === "archive") {
        toggleArchiveHabit(id);
        renderList();
        showToast("Habit status updated", {
          allowUndo: true,
          onUndo: renderList,
        });
      } else if (act === "delete") {
        const name = sorted[idx].title;
        deleteHabit(id);
        renderList();
        showToast(`Deleted "${name}"`, { allowUndo: true, onUndo: renderList });
      } else if (act === "up" && idx > 0) {
        const ids = sorted.map((h) => h.id);
        [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
        reorderHabits(ids);
        renderList();
      } else if (act === "down" && idx < sorted.length - 1) {
        const ids = sorted.map((h) => h.id);
        [ids[idx], ids[idx + 1]] = [ids[idx + 1], ids[idx]];
        reorderHabits(ids);
        renderList();
      }
    });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeEditor();
  });
}

initHeader("habits");
initEvents();
renderList();
