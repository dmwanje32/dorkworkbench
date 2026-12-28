from dataclasses import dataclass
from typing import Dict, List, Optional
from urllib.parse import quote_plus
import json


@dataclass
class DorkSpec:
    target: str = ""
    site: str = ""
    intitle: str = ""
    inurl: str = ""
    intext: str = ""
    inanchor: str = ""
    filetype: str = ""
    ext: str = ""
    before_date: str = ""
    numrange: str = ""
    related: str = ""
    exclude: str = ""
    after_date: str = ""
    raw_extra: str = ""
    person_name: str = ""
    username: str = ""
    email: str = ""
    phone: str = ""
    organization: str = ""
    people_location: str = ""
    people_platform: str = ""
    people_mode: str = ""


def _fmt_value(val: str) -> str:
    val = val.strip()
    if not val:
        return ""
    # Support pipe-separated OR groups like "pdf|xls|csv"
    if "|" in val and " " not in val:
        parts = [p.strip() for p in val.split("|") if p.strip()]
        return "(" + " OR ".join(parts) + ")"
    return val


def _quote_identity(val: str) -> str:
    val = val.strip().replace('"', "")
    return f'"{val}"' if val else ""


def compile_dork(spec: DorkSpec) -> str:
    parts: List[str] = []

    domain = (spec.site or spec.target).strip()
    if domain:
        parts.append(f"site:{domain}")

    mapping = [
        ("intitle", spec.intitle),
        ("inurl", spec.inurl),
        ("intext", spec.intext),
        ("inanchor", spec.inanchor),
        ("filetype", spec.filetype),
        ("ext", spec.ext),
        ("numrange", spec.numrange),
        ("related", spec.related),
    ]
    for op, raw_val in mapping:
        formatted = _fmt_value(raw_val)
        if formatted:
            parts.append(f"{op}:{formatted}")

    if spec.after_date.strip():
        parts.append(f"after:{spec.after_date.strip()}")
    if spec.before_date.strip():
        parts.append(f"before:{spec.before_date.strip()}")

    person_fields = [
        spec.person_name,
        spec.username,
        spec.email,
        spec.phone,
        spec.organization,
        spec.people_location,
    ]
    for value in person_fields:
        quoted = _quote_identity(value)
        if quoted:
            parts.append(quoted)

    if spec.people_platform.strip():
        platforms = [
            f"inurl:{platform.strip().replace('https://', '').replace('http://', '').replace('www.', '')}"
            for platform in spec.people_platform.split("|")
            if platform.strip()
        ]
        if platforms:
            parts.append("(" + " OR ".join(platforms) + ")")
    if spec.raw_extra.strip():
        parts.append(spec.raw_extra.strip())

    for term in spec.exclude.replace(",", " ").split():
        term = term.strip()
        if term:
            parts.append(f"-{term}")

    return " ".join(parts).strip()


def build_search_urls(query: str) -> Dict[str, str]:
    q = quote_plus(query)
    return {
        "google": f"https://www.google.com/search?q={q}",
        "duckduckgo": f"https://duckduckgo.com/?q={q}",
        "bing": f"https://www.bing.com/search?q={q}",
        "brave": f"https://search.brave.com/search?q={q}",
        "startpage": f"https://www.startpage.com/sp/search?query={q}",
        "yahoo": f"https://search.yahoo.com/search?p={q}",
        "yandex": f"https://yandex.com/search/?text={q}",
        "baidu": f"https://www.baidu.com/s?wd={q}",
    }


def apply_preset(spec: DorkSpec, preset_json_str: str, preset_id: str) -> DorkSpec:
    presets = json.loads(preset_json_str)
    match = next((p for p in presets if p["id"] == preset_id), None)
    if not match:
        return spec

    ops = match.get("operators", {})
    return DorkSpec(
        target=spec.target,
        site=spec.site,
        intitle=ops.get("intitle", spec.intitle),
        inurl=ops.get("inurl", spec.inurl),
        intext=ops.get("intext", spec.intext),
        inanchor=ops.get("inanchor", spec.inanchor),
        filetype=ops.get("filetype", spec.filetype),
        ext=ops.get("ext", spec.ext),
        before_date=ops.get("before", spec.before_date),
        numrange=ops.get("numrange", spec.numrange),
        related=ops.get("related", spec.related),
        exclude=spec.exclude,
        after_date=ops.get("after", spec.after_date),
        raw_extra=ops.get("raw_extra", spec.raw_extra),
        person_name=ops.get("person_name", spec.person_name),
        username=ops.get("username", spec.username),
        email=ops.get("email", spec.email),
        phone=ops.get("phone", spec.phone),
        organization=ops.get("organization", spec.organization),
        people_location=ops.get("location", spec.people_location),
        people_platform=ops.get("platform", spec.people_platform),
        people_mode=ops.get("mode", spec.people_mode),
    )


def export_findings_markdown(target: str, entries: List[Dict[str, str]]) -> str:
    lines = [f"# Dork Research Log — {target or 'General'}", ""]
    for item in entries:
        lines.append(f"- **Query:** `{item.get('query', '')}`")
        if item.get("note"):
            lines.append(f"  - Note: {item['note']}")
        if item.get("url"):
            lines.append(f"  - URL: {item['url']}")
    return "\n".join(lines)
try:
    from js import window
    from pyodide.ffi import to_js
    import json as _json

    def _js_compile(spec_proxy):
        d = spec_proxy.to_py()
        spec = DorkSpec(**{k: v for k, v in d.items() if k in DorkSpec.__dataclass_fields__})
        return compile_dork(spec)

    def _js_export_md(target, entries_proxy):
        entries = entries_proxy.to_py()
        return export_findings_markdown(target, entries)

    window.__dorkCompile = _js_compile
    window.__dorkExportMd = _js_export_md
except ImportError:
    pass