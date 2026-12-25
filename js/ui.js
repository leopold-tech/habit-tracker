import { loadState, updateSettings, undoLastAction } from "./storage.js";

const NAV_ITEMS = [
  { href: "index.html", label: "Today", id: "today" },
  { href: "habits.html", label: "Habits", id: "habits" },
  { href: "calendar.html", label: "History", id: "calendar" },
  { href: "analytics.html", label: "Insights", id: "analytics" },
  { href: "settings.html", label: "Settings", id: "settings" },
];

export function applyVisualPreferences(settings = loadState().settings) {
  document.documentElement.setAttribute(
    "data-theme",
    settings.theme || "light",
  );
  document.documentElement.style.setProperty(
    "--ui-scale",
    String(settings.uiScale || 1),
  );
}

export function initHeader(activePageId) {
  const state = loadState();
  applyVisualPreferences(state.settings);

  const mount = document.getElementById("app-header");
  if (!mount) return;

  const isDark = state.settings.theme === "dark";

  mount.innerHTML = `
    <div class="header-inner">
      <a href="index.html" class="brand" aria-label="Folio Habit Journal Home">
        <span class="brand-mark">✒</span>
        <span>Folio Journal</span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        ${NAV_ITEMS.map(
          (item) => `
          <a class="nav-link" href="${item.href}" ${item.id === activePageId ? 'aria-current="page"' : ""}>
            ${item.label}
          </a>
        `,
        ).join("")}
      </nav>
      <div class="header-actions">
        <button type="button" class="btn btn-sm btn-ghost" id="theme-quick-toggle" title="Toggle Paper / Evening theme">
          ${isDark ? "☀️ Paper" : "🌙 Ink"}
        </button>
      </div>
    </div>
  `;

  const toggleBtn = document.getElementById("theme-quick-toggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const current = loadState().settings.theme;
      const next = current === "dark" ? "light" : "dark";
      const updated = updateSettings({ theme: next });
      applyVisualPreferences(updated);
      toggleBtn.textContent = next === "dark" ? "☀️ Paper" : "🌙 Ink";
      window.dispatchEvent(
        new CustomEvent("folio:themechange", { detail: updated }),
      );
    });
  }
}

let toastTimer = null;

export function showToast(message, { allowUndo = false, onUndo = null } = {}) {
  let shelf = document.getElementById("toast-shelf");
  if (!shelf) {
    shelf = document.createElement("div");
    shelf.id = "toast-shelf";
    shelf.className = "toast-shelf";
    shelf.setAttribute("aria-live", "polite");
    document.body.appendChild(shelf);
  }

  shelf.innerHTML = "";
  if (toastTimer) clearTimeout(toastTimer);

  const toast = document.createElement("div");
  toast.className = "toast";
  toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

  if (allowUndo) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-undo";
    btn.textContent = "Undo";
    btn.addEventListener("click", () => {
      if (undoLastAction()) {
        shelf.innerHTML = "";
        if (typeof onUndo === "function") onUndo();
      }
    });
    toast.appendChild(btn);
  }

  shelf.appendChild(toast);
  toastTimer = setTimeout(() => {
    toast.remove();
  }, 4000);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function getCategoryPillClass(category) {
  switch (category) {
    case "Health":
      return "pill-sage";
    case "Study":
      return "pill-slate";
    case "Work":
      return "pill-ochre";
    case "Personal":
      return "pill-terracotta";
    default:
      return "";
  }
}
