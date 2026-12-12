#!/usr/bin/env python3
"""Probe alternate public sources for GLM/Kimi labeled responses."""

import json
import urllib.parse
import urllib.request


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.load(resp)


for ds in ["lmsys/lmsys-chat-1m"]:
    try:
        d = get(f"https://huggingface.co/api/datasets/{ds}")
        print(ds, "gated=", d.get("gated"), "private=", d.get("private"))
    except Exception as exc:  # noqa: BLE001
        print(ds, "ERR", exc)

for query in ["glm-4 responses", "kimi responses", "moonshot kimi chat"]:
    try:
        q = urllib.parse.quote(query)
        hits = get(f"https://huggingface.co/api/datasets?search={q}&limit=10")
        print(query, [h.get("id") for h in hits])
    except Exception as exc:  # noqa: BLE001
        print(query, "ERR", exc)
