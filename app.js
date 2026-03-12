const STORAGE_KEY = "insight-ledger-entries-v1";

const state = {
  entries: [],
  currentView: "homeView",
  editingId: null
};

const els = {
  views: document.querySelectorAll(".view"),
  navButtons: document.querySelectorAll("[data-nav]"),
  insightCount: document.getElementById("insightCount"),
  recentInsights: document.getElementById("recentInsights"),
  insightsList: document.getElementById("insightsList"),
  searchResults: document.getElementById("searchResults"),
  searchResultsMeta: document.getElementById("searchResultsMeta"),
  sortSelect: document.getElementById("sortSelect"),
  searchSortSelect: document.getElementById("searchSortSelect"),
  searchInput: document.getElementById("searchInput"),
  categoryFilter: document.getElementById("categoryFilter"),
  sourceFilter: document.getElementById("sourceFilter"),
  clearSearchBtn: document.getElementById("clearSearchBtn"),
  quickAddBtn: document.getElementById("quickAddBtn"),
  exportJsonBtn: document.getElementById("exportJsonBtn"),
  importJsonInput: document.getElementById("importJsonInput"),
  clearAllBtn: document.getElementById("clearAllBtn"),
  template: document.getElementById("insightCardTemplate"),

  form: document.getElementById("insightForm"),
  entryId: document.getElementById("entryId"),
  insightNumber: document.getElementById("insightNumber"),
  insightDate: document.getElementById("insightDate"),
  insightTitle: document.getElementById("insightTitle"),
  insightCategory: document.getElementById("insightCategory"),
  insightBody: document.getElementById("insightBody"),
  insightSource: document.getElementById("insightSource"),
  insightTags: document.getElementById("insightTags"),
  formHeading: document.getElementById("formHeading"),
  saveBtn: document.getElementById("saveBtn"),
  cancelEditBtn: document.getElementById("cancelEditBtn")
};

document.addEventListener("DOMContentLoaded", init);

function init() {
  loadEntries();
  attachEvents();
  resetForm();
  renderAll();
  registerServiceWorker();
}

function attachEvents() {
  els.navButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const viewId = btn.dataset.nav;
      navigate(viewId);

      if (viewId === "addView" && !state.editingId) {
        resetForm();
      }
    });
  });

  els.form.addEventListener("submit", handleSubmit);
  els.cancelEditBtn.addEventListener("click", () => {
    state.editingId = null;
    resetForm();
    navigate("addView");
  });

  els.sortSelect.addEventListener("change", renderInsightsList);
  els.searchSortSelect.addEventListener("change", renderSearchResults);
  els.searchInput.addEventListener("input", renderSearchResults);
  els.categoryFilter.addEventListener("change", renderSearchResults);
  els.sourceFilter.addEventListener("change", renderSearchResults);

  els.clearSearchBtn.addEventListener("click", () => {
    els.searchInput.value = "";
    els.categoryFilter.value = "";
    els.sourceFilter.value = "";
    els.searchSortSelect.value = "newest";
    renderSearchResults();
  });

  els.quickAddBtn.addEventListener("click", () => {
    state.editingId = null;
    resetForm();
    navigate("addView");
    els.insightTitle.focus();
  });

  els.exportJsonBtn.addEventListener("click", exportEntriesAsJson);
  els.importJsonInput.addEventListener("change", importEntriesFromJson);

  els.clearAllBtn.addEventListener("click", () => {
    if (!state.entries.length) {
      alert("There are no insights to delete.");
      return;
    }

    const confirmed = confirm("Delete all insights? This cannot be undone.");
    if (!confirmed) return;

    state.entries = [];
    saveEntries();
    state.editingId = null;
    resetForm();
    renderAll();
    navigate("homeView");
  });
}

function navigate(viewId) {
  state.currentView = viewId;

  els.views.forEach((view) => {
    view.classList.toggle("active", view.id === viewId);
  });

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.nav === viewId);
  });

  if (viewId === "searchView") {
    renderSearchResults();
  }

  if (viewId === "viewView") {
    renderInsightsList();
  }
}

function handleSubmit(event) {
  event.preventDefault();

  const entry = {
    id: state.editingId || createId(),
    insightNumber: els.insightNumber.value.trim(),
    sequenceNumber: extractSequenceNumber(els.insightNumber.value.trim()),
    title: els.insightTitle.value.trim(),
    category: els.insightCategory.value,
    insight: els.insightBody.value.trim(),
    source: els.insightSource.value.trim(),
    date: els.insightDate.value,
    tags: els.insightTags.value.trim(),
    createdAt: state.editingId ? getExistingCreatedAt(state.editingId) : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  if (!entry.title || !entry.category || !entry.insight || !entry.source || !entry.date) {
    alert("Please complete all required fields.");
    return;
  }

  if (state.editingId) {
    const index = state.entries.findIndex((item) => item.id === state.editingId);
    if (index !== -1) {
      state.entries[index] = entry;
    }
  } else {
    state.entries.push(entry);
  }

  saveEntries();
  state.editingId = null;
  resetForm();
  renderAll();
  navigate("viewView");
}

function resetForm() {
  els.form.reset();
  els.entryId.value = "";
  els.insightDate.value = getTodayDateString();
  els.insightNumber.value = generateNextInsightNumber();
  els.formHeading.textContent = "Add Insight";
  els.saveBtn.textContent = "Save Insight";
  els.cancelEditBtn.hidden = true;
}

function enterEditMode(id) {
  const entry = state.entries.find((item) => item.id === id);
  if (!entry) return;

  state.editingId = id;
  els.entryId.value = entry.id;
  els.insightNumber.value = entry.insightNumber;
  els.insightDate.value = entry.date;
  els.insightTitle.value = entry.title;
  els.insightCategory.value = entry.category;
  els.insightBody.value = entry.insight;
  els.insightSource.value = entry.source;
  els.insightTags.value = entry.tags || "";

  els.formHeading.textContent = "Edit Insight";
  els.saveBtn.textContent = "Update Insight";
  els.cancelEditBtn.hidden = false;

  navigate("addView");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function deleteEntry(id) {
  const entry = state.entries.find((item) => item.id === id);
  if (!entry) return;

  const confirmed = confirm(`Delete ${entry.insightNumber}?`);
  if (!confirmed) return;

  state.entries = state.entries.filter((item) => item.id !== id);
  saveEntries();

  if (state.editingId === id) {
    state.editingId = null;
    resetForm();
  }

  renderAll();
}

function renderAll() {
  updateInsightCount();
  updateSourceFilterOptions();
  renderRecentInsights();
  renderInsightsList();
  renderSearchResults();
}

function renderRecentInsights() {
  const recent = getSortedEntries("newest").slice(0, 3);
  renderCardCollection(els.recentInsights, recent, { emptyText: "No insights yet." });
}

function renderInsightsList() {
  const sort = els.sortSelect.value || "newest";
  const sorted = getSortedEntries(sort);
  renderCardCollection(els.insightsList, sorted, { emptyText: "No insights saved yet." });
}

function renderSearchResults() {
  const text = els.searchInput.value.trim().toLowerCase();
  const category = els.categoryFilter.value;
  const source = els.sourceFilter.value;
  const sort = els.searchSortSelect.value || "newest";

  let filtered = [...state.entries].filter((entry) => {
    const matchesText =
      !text ||
      [
        entry.insightNumber,
        entry.title,
        entry.category,
        entry.insight,
        entry.source,
        entry.tags,
        entry.date
      ]
        .join(" ")
        .toLowerCase()
        .includes(text);

    const matchesCategory = !category || entry.category === category;
    const matchesSource = !source || entry.source === source;

    return matchesText && matchesCategory && matchesSource;
  });

  filtered = sortEntries(filtered, sort);

  els.searchResultsMeta.textContent = `${filtered.length} result${filtered.length === 1 ? "" : "s"}`;
  renderCardCollection(els.searchResults, filtered, { emptyText: "No matching insights found." });
}

function renderCardCollection(container, entries, options = {}) {
  container.innerHTML = "";

  if (!entries.length) {
    const div = document.createElement("div");
    div.className = container.id === "recentInsights" ? "empty-state-inline" : "empty-state";
    div.innerHTML = `<p>${options.emptyText || "No entries found."}</p>`;
    container.appendChild(div);
    return;
  }

  const fragment = document.createDocumentFragment();

  entries.forEach((entry) => {
    const card = buildCard(entry);
    fragment.appendChild(card);
  });

  container.appendChild(fragment);
}

function buildCard(entry) {
  const node = els.template.content.firstElementChild.cloneNode(true);

  node.querySelector(".insight-number").textContent = entry.insightNumber;
  node.querySelector(".category-badge").textContent = entry.category;
  node.querySelector(".insight-title").textContent = entry.title;
  node.querySelector(".insight-date").textContent = formatDisplayDate(entry.date);
  node.querySelector(".insight-source").textContent = entry.source;
  node.querySelector(".insight-body").textContent = entry.insight;

  const tagsWrap = node.querySelector(".tags-wrap");
  const tagsText = node.querySelector(".insight-tags");
  if (entry.tags && entry.tags.trim()) {
    tagsText.textContent = entry.tags;
    tagsWrap.hidden = false;
  } else {
    tagsWrap.hidden = true;
  }

  node.querySelector(".edit-btn").addEventListener("click", () => enterEditMode(entry.id));
  node.querySelector(".delete-btn").addEventListener("click", () => deleteEntry(entry.id));

  return node;
}

function updateInsightCount() {
  els.insightCount.textContent = state.entries.length;
}

function updateSourceFilterOptions() {
  const current = els.sourceFilter.value;
  const sources = [...new Set(state.entries.map((entry) => entry.source).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  els.sourceFilter.innerHTML = `<option value="">All Sources</option>`;
  sources.forEach((source) => {
    const option = document.createElement("option");
    option.value = source;
    option.textContent = source;
    els.sourceFilter.appendChild(option);
  });

  if (sources.includes(current)) {
    els.sourceFilter.value = current;
  }
}

function getSortedEntries(sortMode) {
  return sortEntries([...state.entries], sortMode);
}

function sortEntries(entries, sortMode) {
  switch (sortMode) {
    case "oldest":
      return entries.sort((a, b) => compareDatesAsc(a.date, b.date) || a.sequenceNumber - b.sequenceNumber);
    case "number":
      return entries.sort((a, b) => a.sequenceNumber - b.sequenceNumber);
    case "newest":
    default:
      return entries.sort((a, b) => compareDatesDesc(a.date, b.date) || b.sequenceNumber - a.sequenceNumber);
  }
}

function compareDatesDesc(a, b) {
  return new Date(b).getTime() - new Date(a).getTime();
}

function compareDatesAsc(a, b) {
  return new Date(a).getTime() - new Date(b).getTime();
}

function generateNextInsightNumber() {
  const maxSequence = state.entries.reduce((max, entry) => {
    return Math.max(max, Number(entry.sequenceNumber || 0));
  }, 0);

  const next = maxSequence + 1;
  return `INSIGHT ${String(next).padStart(3, "0")}`;
}

function extractSequenceNumber(insightNumber) {
  const match = insightNumber.match(/(\d+)/);
  return match ? Number(match[1]) : state.entries.length + 1;
}

function createId() {
  return `insight_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function getExistingCreatedAt(id) {
  const existing = state.entries.find((item) => item.id === id);
  return existing?.createdAt || new Date().toISOString();
}

function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDisplayDate(dateString) {
  if (!dateString) return "";
  const [year, month, day] = dateString.split("-");
  if (!year || !month || !day) return dateString;
  return `${year}-${month}-${day}`;
}

function loadEntries() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    state.entries = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(state.entries)) state.entries = [];
  } catch (error) {
    console.error("Failed to load entries:", error);
    state.entries = [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.entries));
}

function exportEntriesAsJson() {
  const payload = {
    app: "Insight Ledger",
    exportedAt: new Date().toISOString(),
    count: state.entries.length,
    entries: state.entries
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `insight-ledger-export-${getTodayDateString()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function importEntriesFromJson(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const imported = JSON.parse(reader.result);
      const incomingEntries = Array.isArray(imported)
        ? imported
        : Array.isArray(imported.entries)
        ? imported.entries
        : null;

      if (!incomingEntries) {
        throw new Error("JSON does not contain a valid entries array.");
      }

      const normalized = incomingEntries
        .map(normalizeImportedEntry)
        .filter(Boolean);

      const merged = mergeEntries(state.entries, normalized);
      state.entries = merged;
      saveEntries();
      renderAll();
      resetForm();
      alert(`Imported ${normalized.length} insight(s).`);
    } catch (error) {
      console.error(error);
      alert("Import failed. Please use a valid Insight Ledger JSON file.");
    } finally {
      event.target.value = "";
    }
  };

  reader.readAsText(file);
}

function normalizeImportedEntry(entry) {
  if (!entry || typeof entry !== "object") return null;

  const sequenceNumber = Number(entry.sequenceNumber) || extractSequenceNumber(entry.insightNumber || "");
  const insightNumber =
    entry.insightNumber && typeof entry.insightNumber === "string"
      ? entry.insightNumber
      : `INSIGHT ${String(sequenceNumber || 1).padStart(3, "0")}`;

  return {
    id: entry.id || createId(),
    insightNumber,
    sequenceNumber: sequenceNumber || 1,
    title: String(entry.title || "").trim(),
    category: String(entry.category || "").trim(),
    insight: String(entry.insight || "").trim(),
    source: String(entry.source || "").trim(),
    date: String(entry.date || getTodayDateString()).trim(),
    tags: String(entry.tags || "").trim(),
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
}

function mergeEntries(existing, incoming) {
  const map = new Map();

  [...existing, ...incoming].forEach((entry) => {
    if (!entry.title || !entry.category || !entry.insight || !entry.source || !entry.date) return;

    const key = entry.id || `${entry.insightNumber}_${entry.title}`;
    map.set(key, entry);
  });

  const merged = Array.from(map.values());

  let maxSequence = 0;
  merged.forEach((entry) => {
    maxSequence = Math.max(maxSequence, Number(entry.sequenceNumber || 0));
  });

  merged.forEach((entry, index) => {
    if (!entry.sequenceNumber) {
      maxSequence += 1;
      entry.sequenceNumber = maxSequence;
      entry.insightNumber = `INSIGHT ${String(maxSequence).padStart(3, "0")}`;
    } else if (!entry.insightNumber) {
      entry.insightNumber = `INSIGHT ${String(entry.sequenceNumber).padStart(3, "0")}`;
    }

    if (!entry.id) {
      entry.id = `insight_imported_${index}_${Date.now()}`;
    }
  });

  return merged;
}

async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  try {
    await navigator.serviceWorker.register("./service-worker.js");
  } catch (error) {
    console.error("Service worker registration failed:", error);
  }
}
