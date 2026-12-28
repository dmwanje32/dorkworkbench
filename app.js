if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js");
}

document.getElementById("query-builder").open = true;
document.querySelector(".people-section").open = true;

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
  const categories = [];
  for (const preset of presets) {
    if (!categories.includes(preset.category || "Common")) {
      categories.push(preset.category || "Common");
    }
  }
  for (const p of presets) {
    let group = sel.querySelector(`optgroup[data-category="${p.category || "Common"}"]`);
    if (!group) {
      group = document.createElement("optgroup");
      group.label = p.category || "Common";
      group.dataset.category = p.category || "Common";
      sel.appendChild(group);
    }
    const opt = document.createElement("option");
    opt.value = p.id;
    opt.textContent = p.label;
    group.appendChild(opt);
  }
}

function getSpec() {
  const val = (id) => document.getElementById(id).value;
  const platformValue = val("people_platform");
  const peoplePlatform = platformValue === "all"
    ? Array.from(document.querySelectorAll("#people_platform option"))
      .map((option) => option.value)
      .filter((value) => value && value !== "all")
      .join("|")
    : platformValue;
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
    person_name: val("person_name"),
    username: val("username"),
    email: val("email"),
    phone: val("phone"),
    organization: val("organization"),
    people_location: val("people_location"),
    people_platform: peoplePlatform,
    people_mode: val("people_mode"),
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
  if (spec.person_name.trim()) parts.push(`"${spec.person_name.trim().replaceAll('"', '')}"`);
  if (spec.username.trim()) parts.push(`"${spec.username.trim().replaceAll('"', '')}"`);
  if (spec.email.trim()) parts.push(`"${spec.email.trim().replaceAll('"', '')}"`);
  if (spec.phone.trim()) parts.push(`"${spec.phone.trim().replaceAll('"', '')}"`);
  if (spec.organization.trim()) parts.push(`"${spec.organization.trim().replaceAll('"', '')}"`);
  if (spec.people_location.trim()) parts.push(`"${spec.people_location.trim().replaceAll('"', '')}"`);
  if (spec.people_platform.trim()) {
    const platforms = spec.people_platform
      .split("|")
      .map((platform) => platform.trim())
      .filter(Boolean)
      .map((platform) => `inurl:${platform.replace(/^https?:\/\//, "").replace(/^www\./, "")}`);
    if (platforms.length) parts.push(`(${platforms.join(" OR ")})`);
  }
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
  renderSearchLinks(query, spec);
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
  const fields = ["intitle", "inurl", "intext", "inanchor", "filetype", "ext", "numrange", "related", "raw_extra"];
  const peopleFields = ["person_name", "username", "email", "phone", "organization", "people_location", "people_platform"];
  for (const id of fields) document.getElementById(id).value = "";
  for (const id of peopleFields) {
    const element = document.getElementById(id);
    if (element) {
      element.value = "";
    }
  }
  if (!p) {
    renderQuery();
    return;
  }
  for (const id of fields) {
    document.getElementById(id).value = p.operators[id] || "";
  }
  for (const id of peopleFields) {
    const element = document.getElementById(id);
    if (element) {
      const presetValue = id === "people_platform"
        ? (p.operators.platform || "")
        : (p.operators[id] || "");
      if (id === "people_platform") {
        element.value = presetValue && element.querySelector(`option[value="${presetValue}"]`)
          ? presetValue
          : "all";
      } else {
        element.value = presetValue;
      }
    }
  }
  if (p.operators.mode) document.getElementById("people_mode").value = p.operators.mode;
  renderQuery();
});

for (const id of ["target", "intitle", "inurl", "intext", "inanchor", "filetype", "ext", "after_date", "before_date", "numrange", "related", "exclude", "raw_extra", "person_name", "username", "email", "phone", "organization", "people_location", "people_platform"]) {
  document.getElementById(id).addEventListener("input", renderQuery);
}
document.getElementById("people_mode").addEventListener("change", renderQuery);
document.getElementById("people_platform").addEventListener("change", renderQuery);

const searchEngines = {
  google: {
    label: "Google",
    url: "https://www.google.com/search?q=",
  },
  bing: {
    label: "Bing",
    url: "https://www.bing.com/search?q=",
  },
  duckduckgo: {
    label: "DuckDuckGo",
    url: "https://duckduckgo.com/?q=",
  },
  brave: {
    label: "Brave",
    url: "https://search.brave.com/search?q=",
  },
  startpage: {
    label: "Startpage",
    url: "https://www.startpage.com/sp/search?query=",
  },
  yahoo: {
    label: "Yahoo",
    url: "https://search.yahoo.com/search?p=",
  },
  yandex: {
    label: "Yandex",
    url: "https://yandex.com/search/?text=",
  },
  baidu: {
    label: "Baidu",
    url: "https://www.baidu.com/s?wd=",
  },
};

const platformSearchUrls = {
  "linkedin.com": (q) => `https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(q)}`,
  "github.com": (q) => `https://github.com/search?q=${encodeURIComponent(q)}&type=users`,
  "x.com": (q) => `https://x.com/search?q=${encodeURIComponent(q)}&src=typed_query`,
  "facebook.com": (q) => `https://www.facebook.com/search/top?q=${encodeURIComponent(q)}`,
  "instagram.com": (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:instagram.com`)}`,
  "tiktok.com": (q) => `https://www.tiktok.com/search?q=${encodeURIComponent(q)}`,
  "youtube.com": (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
  "reddit.com": (q) => `https://www.reddit.com/search/?q=${encodeURIComponent(q)}&source=recent`,
  "pinterest.com": (q) => `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`,
  "snapchat.com": (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:snapchat.com`)}`,
  "threads.net": (q) => `https://www.threads.net/search?q=${encodeURIComponent(q)}&serp_type=default`,
  "bsky.app": (q) => `https://bsky.app/search?q=${encodeURIComponent(q)}`,
  "mastodon.social": (q) => `https://mastodon.social/search?q=${encodeURIComponent(q)}`,
  "vk.com": (q) => `https://vk.com/search?c[q]=${encodeURIComponent(q)}&c[section]=people`,
  "telegram.org": (q) => `https://t.me/s/?q=${encodeURIComponent(q)}`,
  "discord.com": (q) => `https://discord.com/channels/@me`,
  "twitch.tv": (q) => `https://www.twitch.tv/search?term=${encodeURIComponent(q)}`,
  "vimeo.com": (q) => `https://vimeo.com/search?q=${encodeURIComponent(q)}`,
  "soundcloud.com": (q) => `https://soundcloud.com/search?q=${encodeURIComponent(q)}`,
  "tumblr.com": (q) => `https://www.tumblr.com/search/${encodeURIComponent(q)}`,
  "medium.com": (q) => `https://medium.com/search?q=${encodeURIComponent(q)}`,
  "quora.com": (q) => `https://www.quora.com/search?q=${encodeURIComponent(q)}&type=profile`,
  "stackoverflow.com": (q) => `https://stackoverflow.com/users?tab=Reputation&search=${encodeURIComponent(q)}`,
  "flickr.com": (q) => `https://www.flickr.com/search/?text=${encodeURIComponent(q)}`,
  "deviantart.com": (q) => `https://www.deviantart.com/search?q=${encodeURIComponent(q)}`,
  "goodreads.com": (q) => `https://www.goodreads.com/search?q=${encodeURIComponent(q)}&search_type=people`,
  "patreon.com": (q) => `https://www.patreon.com/search?q=${encodeURIComponent(q)}`,
  "linktr.ee": (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:linktr.ee`)}`,
  "nextdoor.com": (q) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:nextdoor.com`)}`,
  "meetup.com": (q) => `https://www.meetup.com/find/?keywords=${encodeURIComponent(q)}`,
};

const platformLabels = {
  "linkedin.com": "LinkedIn",
  "github.com": "GitHub",
  "x.com": "X",
  "facebook.com": "Facebook",
  "instagram.com": "Instagram",
  "tiktok.com": "TikTok",
  "youtube.com": "YouTube",
  "reddit.com": "Reddit",
  "pinterest.com": "Pinterest",
  "snapchat.com": "Snapchat",
  "threads.net": "Threads",
  "bsky.app": "Bluesky",
  "mastodon.social": "Mastodon",
  "vk.com": "VK",
  "telegram.org": "Telegram",
  "discord.com": "Discord",
  "twitch.tv": "Twitch",
  "vimeo.com": "Vimeo",
  "soundcloud.com": "SoundCloud",
  "tumblr.com": "Tumblr",
  "medium.com": "Medium",
  "quora.com": "Quora",
  "stackoverflow.com": "Stack Overflow",
  "flickr.com": "Flickr",
  "deviantart.com": "DeviantArt",
  "goodreads.com": "Goodreads",
  "patreon.com": "Patreon",
  "linktr.ee": "Linktree",
  "nextdoor.com": "Nextdoor",
  "meetup.com": "Meetup",
};

function renderSearchLinks(query, spec) {
  const list = document.getElementById("search-links-list");
  const count = document.getElementById("search-links-count");
  list.innerHTML = "";

  if (!query) {
    count.textContent = "0 links";
    list.innerHTML = '<p class="links-empty">Enter a query or identity value to create search links.</p>';
    return;
  }

  const links = [];

  const identityParts = [
    spec.person_name,
    spec.username,
    spec.email,
    spec.phone,
    spec.organization,
    spec.people_location,
  ].map((value) => value.trim()).filter(Boolean);
  const identityQuery = identityParts.join(" ");

  if (identityQuery && spec.people_platform) {
    for (const domain of spec.people_platform.split("|").filter(Boolean)) {
      const builder = platformSearchUrls[domain];
      if (builder) {
        links.push({
          label: platformLabels[domain] || domain,
          detail: "Direct people platform",
          source: "Authentic link",
          icon: (platformLabels[domain] || domain).slice(0, 1).toUpperCase(),
          kind: "direct",
          url: builder(identityQuery),
        });
      }
    }

  }

  for (const engine of Object.values(searchEngines)) {
    links.push({
      label: engine.label,
      detail: "Indexed web search",
      source: "",
      icon: engine.label.slice(0, 1).toUpperCase(),
      kind: "search",
      url: `${engine.url}${encodeURIComponent(query)}`,
    });
  }

  links.push(
    {
      label: "ChatGPT",
      detail: "AI-assisted query",
      source: "AI link",
      icon: "AI",
      kind: "ai",
      url: `https://chatgpt.com/?q=${encodeURIComponent(query)}`,
    },
    {
      label: "Perplexity",
      detail: "AI-assisted research",
      source: "AI link",
      icon: "AI",
      kind: "ai",
      url: `https://www.perplexity.ai/search?q=${encodeURIComponent(query)}`,
    }
  );

  count.textContent = `${links.length} link${links.length === 1 ? "" : "s"}`;
  for (const link of links) {
    const row = document.createElement("div");
    row.className = `search-link search-link-${link.kind}`;

    const icon = document.createElement("span");
    icon.className = "search-link-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = link.icon;

    const content = document.createElement("span");
    content.className = "search-link-content";
    const title = document.createElement("strong");
    title.textContent = link.label;
    const detail = document.createElement("small");
    detail.textContent = link.detail;

    const titleLine = document.createElement("span");
    titleLine.className = "search-link-title-line";
    titleLine.append(title);

    const url = document.createElement("code");
    url.className = "search-link-url";
    url.textContent = link.url;

    content.append(titleLine, detail, url);

    const badge = document.createElement("span");
    badge.className = `source-badge source-badge-${link.kind}`;
    badge.textContent = link.source;
    if (!link.source) badge.hidden = true;

    const actions = document.createElement("span");
    actions.className = "search-link-actions";
    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "preview-button";
    preview.textContent = "Preview";
    preview.addEventListener("click", () => openLinkPreview(link));

    const open = document.createElement("a");
    open.className = "search-link-arrow";
    open.href = link.url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.setAttribute("aria-label", `Open ${link.label}`);
    open.textContent = "↗";
    actions.append(preview, open);

    row.append(icon, content, badge, actions);
    list.appendChild(row);
  }
}

function openLinkPreview(link) {
  const width = 720;
  const height = 560;
  const left = Math.max(0, Math.round((window.screen.width - width) / 2));
  const top = Math.max(0, Math.round((window.screen.height - height) / 2));
  const popup = window.open(
    link.url,
    `dork-preview-${Date.now()}`,
    `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
  );

  if (popup) {
    popup.opener = null;
    return;
  }

  const dialog = document.getElementById("link-preview");
  const frame = document.getElementById("preview-frame");
  const title = document.getElementById("preview-title");
  const url = document.getElementById("preview-url");
  const open = document.getElementById("preview-open");

  title.textContent = `${link.label} preview`;
  url.textContent = link.url;
  open.href = link.url;
  frame.src = link.url;

  if (typeof dialog.showModal === "function") {
    dialog.showModal();
  } else {
    dialog.setAttribute("open", "");
  }
}

function closeLinkPreview() {
  const dialog = document.getElementById("link-preview");
  const frame = document.getElementById("preview-frame");
  if (typeof dialog.close === "function") dialog.close();
  else dialog.removeAttribute("open");
  frame.src = "about:blank";
}

document.getElementById("close-preview").addEventListener("click", closeLinkPreview);

document.getElementById("link-preview").addEventListener("click", (event) => {
  if (event.target === event.currentTarget) closeLinkPreview();
});

document.getElementById("link-preview").addEventListener("close", () => {
  document.getElementById("preview-frame").src = "about:blank";
});

const searchEngineSelect = document.getElementById("search-engine");
const openSearchButton = document.getElementById("open-search");

searchEngineSelect.addEventListener("change", () => {
  const engine = searchEngines[searchEngineSelect.value];
  openSearchButton.textContent = `Open ${engine.label}`;
});

openSearchButton.addEventListener("click", () => {
  const q = renderQuery();
  const engine = searchEngines[searchEngineSelect.value];
  if (q) window.open(`${engine.url}${encodeURIComponent(q)}`, "_blank", "noopener");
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