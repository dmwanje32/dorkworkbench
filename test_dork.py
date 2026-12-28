from python.dork_engine import (
    DorkSpec,
    apply_preset,
    build_search_urls,
    compile_dork,
    export_findings_markdown,
)

spec = DorkSpec(
    target="example.com",
    intitle='"index of /"',
    intext="confidential",
    before_date="2025-01-01",
    filetype="pdf|csv",
    exclude="www,help",
)
person_spec = DorkSpec(
    person_name="Jane Doe",
    email="jane@example.com",
    organization="Example Inc.",
    people_platform="linkedin.com|github.com",
)
q = compile_dork(spec)
person_query = compile_dork(person_spec)
person_without_platform = compile_dork(DorkSpec(
    person_name="Jane Doe",
    people_platform="",
    people_mode="profiles",
))
assert "site:example.com" in q
assert '"Jane Doe"' in person_query
assert '"jane@example.com"' in person_query
assert "inurl:linkedin.com" in person_query
assert "inurl:" not in person_without_platform
assert "intext:confidential" in q
assert "before:2025-01-01" in q
assert "filetype:(pdf OR csv)" in q
assert "-www" in q and "-help" in q

urls = build_search_urls(q)
assert urls["google"].startswith("https://www.google.com/search?q=")

with open("python/presets.json", encoding="utf-8") as f:
    presets_raw = f.read()
preset_spec = apply_preset(DorkSpec(target="example.com"), presets_raw, "exposed-docs")
assert "pdf" in preset_spec.filetype

login_spec = apply_preset(DorkSpec(target="example.com"), presets_raw, "admin-login")
assert login_spec.intitle == '"admin login"' 

md = export_findings_markdown(
    "example.com", [{"query": q, "note": "test", "url": "https://example.com"}]
)
assert "# Dork Research Log" in md
print("OK:", q)