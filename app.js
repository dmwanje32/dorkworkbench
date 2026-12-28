if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

const themeToggle = document.getElementById("theme-toggle");

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("dork_theme", theme);
  const dark = theme === "dark";
  themeToggle.setAttribute("aria-checked", String(dark));
  themeToggle.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  const themeColor = document.querySelector('meta[name="theme-color"]');
  if (themeColor) themeColor.setAttribute("content", dark ? "#0d1323" : "#3157d5");
}

applyTheme(document.documentElement.dataset.theme || "light");
themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

let installPrompt = null;
const installButton = document.getElementById("install-app");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.hidden = false;
});

installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  installButton.hidden = true;
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  installButton.hidden = true;
});

const LOG_KEY = "dork_workbench_log_v1";
let presets = [];

async function initPresets() {
  const res = await fetch("./python/presets.json");
  presets = await res.json();
  const sel = document.getElementById("preset");
  for (const p of presets) {
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    sel.appendChild(opt);
  }
}

function getSpec() {
  const val = (id) => document.getElementById(id).value;
  return {
    target: val("target"),
    site: val("target"),
    intitle: val("intitle"),
    inurl: val("inurl"),
    intext: val("intext"),
    inanchor: val("inanchor"),
    filetype: val("filetype"),
    ext: val("ext"),
    before_date: val("before_date"),
    numrange: val("numrange"),
    related: val("related"),
    after_date: val("after_date"),
    exclude: val("exclude"),
    raw_extra: val("raw_extra"),
  };
}

function compileQueryFallback(spec) {
  const parts = [];
  const formatOperatorValue = (value) => {
    const trimmed = value.trim();
    if (trimmed.includes("|") && !trimmed.includes(" ")) {
      return `(${trimmed.split("|").map((part) => part.trim()).filter(Boolean).join(" OR ")})`;
    }
    return trimmed;
  };
  if (spec.target.trim()) parts.push(`site:${spec.target.trim()}`);
  if (spec.intitle.trim()) parts.push(`intitle:${formatOperatorValue(spec.intitle)}`);
  if (spec.inurl.trim()) parts.push(`inurl:${formatOperatorValue(spec.inurl)}`);
  if (spec.intext.trim()) parts.push(`intext:${formatOperatorValue(spec.intext)}`);
  if (spec.inanchor.trim()) parts.push(`inanchor:${formatOperatorValue(spec.inanchor)}`);
  if (spec.filetype.trim()) parts.push(`filetype:${formatOperatorValue(spec.filetype)}`);
  if (spec.ext.trim()) parts.push(`ext:${formatOperatorValue(spec.ext)}`);
  if (spec.numrange.trim()) parts.push(`numrange:${formatOperatorValue(spec.numrange)}`);
  if (spec.related.trim()) parts.push(`related:${spec.related.trim()}`);
  if (spec.after_date.trim()) parts.push(`after:${spec.after_date.trim()}`);
  if (spec.before_date.trim()) parts.push(`before:${spec.before_date.trim()}`);
  if (spec.raw_extra.trim()) parts.push(spec.raw_extra.trim());
  for (const t of spec.exclude.replaceAll(",", " ").split(/\s+/).filter(Boolean)) {
    parts.push(`-${t}`);
  }
  return parts.join(" ");
}

function renderQuery() {
  const spec = getSpec();
  const pyCompile = window.__dorkCompile;
  const query = pyCompile ? pyCompile(spec) : compileQueryFallback(spec);
  document.getElementById("query-output").textContent = query;
  return query;
}

function loadLog() {
  return JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
}

function renderLog() {
  const ul = document.getElementById("log-list");
  ul.innerHTML = "";
  for (const item of loadLog()) {
    const li = document.createElement("li");
    li.textContent = `${item.query}${item.note ? " — " + item.note : ""}`;
    ul.appendChild(li);
  }
}

document.getElementById("preset").addEventListener("change", (e) => {
  const p = presets.find((x) => x.id === e.target.value);
  const fields = ["intitle", "inurl", "intext", "inanchor", "filetype", "ext", "numrange", "related"];
  for (const id of fields) document.getElementById(id).value = "";
  if (!p) {
    renderQuery();
    return;
  }
  for (const id of fields) {
    document.getElementById(id).value = p.operators[id] || "";
  }
  renderQuery();
});

for (const id of ["target", "intitle", "inurl", "intext", "inanchor", "filetype", "ext", "after_date", "before_date", "numrange", "related", "exclude", "raw_extra"]) {
  document.getElementById(id).addEventListener("input", renderQuery);
}

document.getElementById("open-google").addEventListener("click", () => {
  const q = renderQuery();
  if (q) window.open(`https://www.google.com/search?q=${encodeURIComponent(q)}`, "_blank", "noopener");
});

document.getElementById("open-ddg").addEventListener("click", () => {
  const q = renderQuery();
  if (q) window.open(`https://duckduckgo.com/?q=${encodeURIComponent(q)}`, "_blank", "noopener");
});

document.getElementById("copy-query").addEventListener("click", async () => {
  const q = renderQuery();
  if (q) await navigator.clipboard.writeText(q);
});

document.getElementById("save-log").addEventListener("click", () => {
  const query = renderQuery();
  const note = document.getElementById("note").value.trim();
  if (!query) return;
  const entries = loadLog();
  entries.unshift({ query, note, ts: new Date().toISOString() });
  localStorage.setItem(LOG_KEY, JSON.stringify(entries));
  document.getElementById("note").value = "";
  renderLog();
});

document.getElementById("export-md").addEventListener("click", () => {
  const target = document.getElementById("target").value.trim() || "General";
  const entries = loadLog();
  const md = window.__dorkExportMd
    ? window.__dorkExportMd(target, entries)
    : entries.map((e) => `- \`${e.query}\` ${e.note || ""}`).join("\n");
  const blob = new Blob([md], { type: "text/markdown" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `dork-log-${target}.md`;
  a.click();
});

initPresets().then(renderQuery);
renderLog();