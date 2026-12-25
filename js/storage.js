const STORAGE_KEY = "folio_habit_journal_v1";
const UNDO_KEY = "folio_habit_undo_snapshot";

export const CATEGORIES = [
  { id: "Health", label: "Health", color: "#2f5d50", pill: "pill-sage" },
  { id: "Study", label: "Study", color: "#4a6670", pill: "pill-slate" },
  { id: "Work", label: "Work", color: "#b58428", pill: "pill-ochre" },
  { id: "Personal", label: "Personal", color: "#6e4e68", pill: "pill-plum" },
];

export const DEFAULT_SETTINGS = {
  theme: "light",
  weekStart: 1, // 1 = Monday, 0 = Sunday
  uiScale: 1,
  focusMode: false,
};

export function toDateKey(dateInput = new Date()) {
  const d =
    typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)
      ? parseDateKey(dateInput)
      : new Date(dateInput);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function parseDateKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(dateKey, delta) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function generateId(prefix = "hab") {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function buildStarterState() {
  const today = toDateKey();
  const yesterday = addDays(today, -1);
  const twoDaysAgo = addDays(today, -2);

  const h1 = {
    id: "hab_hydrate",
    title: "Drink 8 glasses of water",
    icon: "💧",
    category: "Health",
    color: "#2f5d50",
    type: "quantitative", // binary | quantitative | negative
    target: 8,
    unit: "glasses",
    frequency: { mode: "daily", days: [0, 1, 2, 3, 4, 5, 6], timesPerWeek: 7 },
    archived: false,
    order: 0,
    createdAt: addDays(today, -14),
  };

  const h2 = {
    id: "hab_read",
    title: "Read 20 pages",
    icon: "📖",
    category: "Study",
    color: "#4a6670",
    type: "quantitative",
    target: 20,
    unit: "pages",
    frequency: { mode: "daily", days: [0, 1, 2, 3, 4, 5, 6], timesPerWeek: 7 },
    archived: false,
    order: 1,
    createdAt: addDays(today, -14),
  };

  const h3 = {
    id: "hab_walk",
    title: "30-minute outdoor walk",
    icon: "🌿",
    category: "Personal",
    color: "#6e4e68",
    type: "binary",
    target: 1,
    unit: "",
    frequency: {
      mode: "times_per_week",
      days: [0, 1, 2, 3, 4, 5, 6],
      timesPerWeek: 4,
    },
    archived: false,
    order: 2,
    createdAt: addDays(today, -14),
  };

  const h4 = {
    id: "hab_nojunk",
    title: "No ultra-processed snacks",
    icon: "🍃",
    category: "Health",
    color: "#b85d43",
    type: "negative",
    target: 1,
    unit: "",
    frequency: { mode: "daily", days: [0, 1, 2, 3, 4, 5, 6], timesPerWeek: 7 },
    archived: false,
    order: 3,
    createdAt: addDays(today, -14),
  };

  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    habits: [h1, h2, h3, h4],
    logs: {
      [twoDaysAgo]: {
        [h1.id]: {
          status: "completed",
          value: 8,
          note: "Started early with lemon water.",
        },
        [h2.id]: { status: "completed", value: 24, note: "" },
        [h3.id]: { status: "completed", value: 1, note: "Evening park loop." },
        [h4.id]: { status: "completed", value: 1, note: "" },
      },
      [yesterday]: {
        [h1.id]: { status: "completed", value: 8, note: "" },
        [h2.id]: {
          status: "completed",
          value: 20,
          note: "Finished chapter 4.",
        },
        [h3.id]: { status: "rest", value: 0, note: "Rainy evening rest day." },
        [h4.id]: { status: "completed", value: 1, note: "" },
      },
    },
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = buildStarterState();
      saveState(initial, false);
      return initial;
    }
    const parsed = JSON.parse(raw);
    return {
      version: 1,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      habits: Array.isArray(parsed.habits) ? parsed.habits : [],
      logs: parsed.logs && typeof parsed.logs === "object" ? parsed.logs : {},
    };
  } catch (err) {
    console.error("Failed to read journal state:", err);
    return buildStarterState();
  }
}

export function saveState(state, recordUndo = true) {
  if (recordUndo) {
    const prev = localStorage.getItem(STORAGE_KEY);
    if (prev) sessionStorage.setItem(UNDO_KEY, prev);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function undoLastAction() {
  const prev = sessionStorage.getItem(UNDO_KEY);
  if (!prev) return false;
  localStorage.setItem(STORAGE_KEY, prev);
  sessionStorage.removeItem(UNDO_KEY);
  return true;
}

export function updateSettings(partial) {
  const state = loadState();
  state.settings = { ...state.settings, ...partial };
  saveState(state, false);
  return state.settings;
}

/* Habit CRUD */
export function saveHabit(habitData) {
  const state = loadState();
  if (habitData.id) {
    const idx = state.habits.findIndex((h) => h.id === habitData.id);
    if (idx !== -1) {
      state.habits[idx] = { ...state.habits[idx], ...habitData };
    }
  } else {
    const newHabit = {
      id: generateId("hab"),
      title: habitData.title.trim(),
      icon: habitData.icon || "✒️",
      category: habitData.category || "Personal",
      color: habitData.color || "#2f5d50",
      type: habitData.type || "binary",
      target: Math.max(1, Number(habitData.target) || 1),
      unit: (habitData.unit || "").trim(),
      frequency: habitData.frequency || {
        mode: "daily",
        days: [0, 1, 2, 3, 4, 5, 6],
        timesPerWeek: 7,
      },
      archived: false,
      order: state.habits.length,
      createdAt: toDateKey(),
    };
    state.habits.push(newHabit);
  }
  saveState(state, true);
  return state;
}

export function deleteHabit(habitId) {
  const state = loadState();
  state.habits = state.habits.filter((h) => h.id !== habitId);
  Object.keys(state.logs).forEach((dateKey) => {
    if (state.logs[dateKey] && state.logs[dateKey][habitId]) {
      delete state.logs[dateKey][habitId];
    }
  });
  saveState(state, true);
}

export function toggleArchiveHabit(habitId) {
  const state = loadState();
  const habit = state.habits.find((h) => h.id === habitId);
  if (habit) {
    habit.archived = !habit.archived;
    saveState(state, true);
  }
}

export function reorderHabits(orderedIds) {
  const state = loadState();
  const map = new Map(state.habits.map((h) => [h.id, h]));
  const reordered = [];
  orderedIds.forEach((id, index) => {
    if (map.has(id)) {
      const item = map.get(id);
      item.order = index;
      reordered.push(item);
      map.delete(id);
    }
  });
  map.forEach((item) => {
    item.order = reordered.length;
    reordered.push(item);
  });
  state.habits = reordered;
  saveState(state, false);
}

/* Logging & Status Evaluation */
export function getLogEntry(state, dateKey, habitId) {
  return state.logs?.[dateKey]?.[habitId] || null;
}

export function setHabitLog(dateKey, habitId, entry) {
  const state = loadState();
  if (!state.logs[dateKey]) state.logs[dateKey] = {};
  if (!entry || (entry.status === "none" && !entry.note)) {
    delete state.logs[dateKey][habitId];
    if (Object.keys(state.logs[dateKey]).length === 0) {
      delete state.logs[dateKey];
    }
  } else {
    state.logs[dateKey][habitId] = {
      status: entry.status || "none", // 'completed' | 'rest' | 'slipped' | 'none'
      value: Number(entry.value) || 0,
      note: (entry.note || "").trim(),
    };
  }
  saveState(state, true);
  return state;
}

export function isHabitScheduledOnDate(habit, dateKey) {
  const mode = habit.frequency?.mode || "daily";
  if (mode === "daily" || mode === "times_per_week") return true;
  if (mode === "weekdays") {
    const dayOfWeek = parseDateKey(dateKey).getDay();
    return (
      Array.isArray(habit.frequency.days) &&
      habit.frequency.days.includes(dayOfWeek)
    );
  }
  return true;
}

export function isEntryCompleted(habit, entry) {
  if (!entry) return false;
  if (entry.status === "completed") {
    if (habit.type === "quantitative") {
      return (Number(entry.value) || 0) >= (Number(habit.target) || 1);
    }
    return true;
  }
  if (
    habit.type === "quantitative" &&
    (Number(entry.value) || 0) >= (Number(habit.target) || 1)
  ) {
    return true;
  }
  return false;
}

/* Dynamic Streak Engine (Respects Custom Schedules, X/week & Rest/Freeze Days) */
export function calculateHabitStats(habit, logs, weekStart = 1) {
  const todayKey = toDateKey();
  const startKey =
    habit.createdAt && habit.createdAt < todayKey
      ? habit.createdAt
      : addDays(todayKey, -365);

  // Collect all logged dates and determine earliest relevant date
  let earliest = startKey;
  let totalCompletions = 0;

  Object.keys(logs).forEach((dKey) => {
    const entry = logs[dKey]?.[habit.id];
    if (entry) {
      if (dKey < earliest) earliest = dKey;
      if (isEntryCompleted(habit, entry)) totalCompletions += 1;
    }
  });

  // Weekly quota helper for "times_per_week" habits
  if (habit.frequency?.mode === "times_per_week") {
    return calculateWeeklyQuotaStreaks(
      habit,
      logs,
      earliest,
      todayKey,
      weekStart,
      totalCompletions,
    );
  }

  let currentStreak = 0;
  let longestStreak = 0;
  let running = 0;

  let cursor = earliest;
  while (cursor <= todayKey) {
    const entry = logs[cursor]?.[habit.id];
    const completed = isEntryCompleted(habit, entry);
    const isRest = entry?.status === "rest";
    const scheduled = isHabitScheduledOnDate(habit, cursor);

    if (completed) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else if (isRest || !scheduled) {
      // Grace/Rest day or non-scheduled weekday preserves the streak without incrementing
    } else if (cursor < todayKey) {
      // Past scheduled day missed
      running = 0;
    }
    cursor = addDays(cursor, 1);
  }

  currentStreak = running;
  return { currentStreak, longestStreak, totalCompletions };
}

function getWeekBucketKey(dateKey, weekStart) {
  const d = parseDateKey(dateKey);
  const diff = (d.getDay() - weekStart + 7) % 7;
  d.setDate(d.getDate() - diff);
  return toDateKey(d);
}

function calculateWeeklyQuotaStreaks(
  habit,
  logs,
  earliest,
  todayKey,
  weekStart,
  totalCompletions,
) {
  const targetPerWeek = Math.max(1, Number(habit.frequency?.timesPerWeek) || 3);
  const weekCounts = new Map();
  const weekRests = new Map();

  let cursor = earliest;
  while (cursor <= todayKey) {
    const wk = getWeekBucketKey(cursor, weekStart);
    if (!weekCounts.has(wk)) {
      weekCounts.set(wk, 0);
      weekRests.set(wk, 0);
    }
    const entry = logs[cursor]?.[habit.id];
    if (isEntryCompleted(habit, entry)) {
      weekCounts.set(wk, weekCounts.get(wk) + 1);
    } else if (entry?.status === "rest") {
      weekRests.set(wk, weekRests.get(wk) + 1);
    }
    cursor = addDays(cursor, 1);
  }

  const currentWeekKey = getWeekBucketKey(todayKey, weekStart);
  const weeks = Array.from(weekCounts.keys()).sort();
  let running = 0;
  let longest = 0;

  weeks.forEach((wk) => {
    const done = weekCounts.get(wk) || 0;
    const rests = weekRests.get(wk) || 0;
    if (done + rests >= targetPerWeek) {
      running += 1;
      if (running > longest) longest = running;
    } else if (wk !== currentWeekKey) {
      running = 0;
    }
  });

  // Return streak in days-equivalent or active completed days in streak weeks
  return {
    currentStreak: running,
    longestStreak: longest,
    totalCompletions,
    isWeeklyUnit: true,
  };
}

/* Backup Export / Import / Reset */
export function exportStateJSON() {
  const state = loadState();
  return JSON.stringify(state, null, 2);
}

export function importStateJSON(jsonString) {
  const parsed = JSON.parse(jsonString);
  if (
    !parsed ||
    !Array.isArray(parsed.habits) ||
    typeof parsed.logs !== "object"
  ) {
    throw new Error("Invalid backup structure: missing habits or logs.");
  }
  const normalized = {
    version: 1,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
    habits: parsed.habits,
    logs: parsed.logs,
  };
  saveState(normalized, true);
  return normalized;
}

export function resetAllData() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(UNDO_KEY);
  return loadState();
}
