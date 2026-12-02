#!/usr/bin/env python3
import json, sys, urllib.request
from datetime import datetime, timezone
from pathlib import Path

URL = "http://127.0.0.1:8000/openapi.json"
OUT = Path("docs/API-REFERENCE.md")
METHODS = ["get", "post", "put", "patch", "delete", "options", "head"]

with urllib.request.urlopen(URL, timeout=10) as r:
    schema = json.load(r)

info = schema.get("info", {})
paths = schema.get("paths", {})
lines = [
    "# CloudLab API Reference", "",
    "Generated directly from the running FastAPI OpenAPI schema.", "",
    f"- **API title:** {info.get('title', 'CloudLab API')}",
    f"- **API version:** {info.get('version', '1.0.0')}",
    f"- **Schema source:** `{URL}`",
    f"- **Generated (UTC):** {datetime.now(timezone.utc).isoformat()}", "",
    "Interactive docs are available at `/docs` (Swagger UI) and `/redoc` (ReDoc) while the backend is running.", "",
    "## Endpoints", "",
    "| Method | Path | Summary | Tags |",
    "|---|---|---|---|",
]
count = 0
for path in sorted(paths):
    for m in METHODS:
        op = paths[path].get(m)
        if isinstance(op, dict):
            count += 1
            summary = str(op.get("summary") or op.get("operationId") or "").replace("|", "\\|").replace("\n", " ")
            tags = ", ".join(op.get("tags", [])).replace("|", "\\|")
            lines.append(f"| `{m.upper()}` | `{path}` | {summary} | {tags} |")

lines.extend(["", f"**Total documented operations:** {count}", "", "## Regeneration", "", "```bash", "python3 scripts/docs/generate_api_reference.py", "```", ""])
OUT.write_text("\n".join(lines), encoding="utf-8")
print(f"Generated {OUT} ({count} operations)")
