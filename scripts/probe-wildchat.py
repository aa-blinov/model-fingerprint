#!/usr/bin/env python3
"""Probe WildChat-1M model availability via the datasets-server filter API."""

import json
import urllib.parse
import urllib.request

BASE = "https://datasets-server.huggingface.co/filter?dataset=allenai/WildChat-1M&config=default&split=train&offset=0&length=1&where="


def total_for(where):
    url = BASE + urllib.parse.quote(where, safe="")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(req, timeout=180) as resp:
            data = json.load(resp)
        models = [row["row"].get("model") for row in data.get("rows", [])]
        return data.get("num_rows_total"), models
    except Exception as exc:  # noqa: BLE001 - probe script reports any failure
        return f"ERR {exc}", []


for pat in ["glm", "kimi", "moonshot", "qwen", "chatglm", "deepseek"]:
    where = "\"model\" LIKE '%" + pat + "%'"
    print(pat, total_for(where))
