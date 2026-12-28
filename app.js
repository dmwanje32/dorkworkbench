if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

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
    filetype: val("filetype"),
    after_date: val("after_date"),
    exclude: val("exclude"),
    raw_extra: val("raw_extra"),
  };
}

function compileQueryFallback(spec) {
  const parts = [];
  if (spec.target.trim()) parts.push(`site:${spec.target.trim()}`);
  if (spec.intitle.trim()) parts.push(`intitle:${spec.intitle.trim()}`);
  if (spec.inurl.trim()) parts.push(`inurl:${spec.inurl.trim()}`);
  if (spec.filetype.trim()) parts.push(`filetype:${spec.filetype.trim()}`);
  if (spec.after_date.trim()) parts.push(`after:${spec.after_date.trim()}`);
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
  if (!p) return;
  document.getElementById("intitle").value = p.operators.intitle || "";
  document.getElementById("inurl").value = p.operators.inurl || "";
  document.getElementById("filetype").value = p.operators.filetype || "";
  renderQuery();
});

for (const id of ["target", "intitle", "inurl", "filetype", "after_date", "exclude", "raw_extra"]) {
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