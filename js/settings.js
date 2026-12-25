import {
  loadState,
  updateSettings,
  exportStateJSON,
  importStateJSON,
  resetAllData,
  toDateKey,
} from "./storage.js";
import { initHeader, applyVisualPreferences, showToast } from "./ui.js";

function syncControls() {
  const { settings } = loadState();
  document.getElementById("set-theme").value = settings.theme || "light";
  document.getElementById("set-week-start").value = String(
    settings.weekStart ?? 1,
  );
  const scale = Number(settings.uiScale) || 1;
  document.getElementById("set-ui-scale").value = String(scale);
  document.getElementById("scale-readout").textContent =
    `${Math.round(scale * 100)}%`;
}

function handleFileRestore(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const restored = importStateJSON(String(reader.result));
      applyVisualPreferences(restored.settings);
      syncControls();
      showToast(`Restored ${restored.habits.length} habits from backup`, {
        allowUndo: true,
        onUndo: syncControls,
      });
    } catch (err) {
      showToast(`Restore failed: ${err.message}`);
    }
  };
  reader.readAsText(file);
}

function initEvents() {
  document.getElementById("set-theme").addEventListener("change", (e) => {
    const updated = updateSettings({ theme: e.target.value });
    applyVisualPreferences(updated);
    const headerBtn = document.getElementById("theme-quick-toggle");
    if (headerBtn)
      headerBtn.textContent = updated.theme === "dark" ? "☀️ Paper" : "🌙 Ink";
  });

  document.getElementById("set-week-start").addEventListener("change", (e) => {
    updateSettings({ weekStart: Number(e.target.value) });
    showToast("Week start preference saved");
  });

  document.getElementById("set-ui-scale").addEventListener("input", (e) => {
    const scale = Number(e.target.value);
    document.getElementById("scale-readout").textContent =
      `${Math.round(scale * 100)}%`;
    const updated = updateSettings({ uiScale: scale });
    applyVisualPreferences(updated);
  });

  window.addEventListener("folio:themechange", syncControls);

  // Export JSON
  document.getElementById("btn-export-json").addEventListener("click", () => {
    const json = exportStateJSON();
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `folio-habit-journal-${toDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Backup JSON downloaded");
  });

  // Import JSON via click or drag-and-drop
  const dropZone = document.getElementById("import-drop-zone");
  const fileInput = document.getElementById("import-file-input");

  dropZone.addEventListener("click", () => fileInput.click());
  dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", (e) => {
    handleFileRestore(e.target.files?.[0]);
    fileInput.value = "";
  });

  dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropZone.classList.add("dragover");
  });

  dropZone.addEventListener("dragleave", () => {
    dropZone.classList.remove("dragover");
  });

  dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropZone.classList.remove("dragover");
    handleFileRestore(e.dataTransfer?.files?.[0]);
  });

  // Reset Data with Confirmation
  document.getElementById("btn-reset-data").addEventListener("click", () => {
    const confirmed = window.confirm(
      "Reset all habits, completion logs, and notes? Consider downloading a JSON backup first.",
    );
    if (!confirmed) return;
    const fresh = resetAllData();
    applyVisualPreferences(fresh.settings);
    syncControls();
    showToast("Ledger reset to starter defaults");
  });
}

initHeader("settings");
syncControls();
initEvents();
