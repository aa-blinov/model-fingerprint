#!/usr/bin/env python3
"""Build the labeled response corpus from the authors' public release.

Downloads each pre-generated response file from the llm-idiosyncrasies
project (MIT) on Google Drive (about 40 MB and 11K responses per model),
then stride-samples RESPONSES_PER_CLASS valid conversations spread over
the whole file into data/corpus.jsonl: {label, profileId, prompt,
response} per line. Raw downloads land in data/raw/ (git-ignored).

Usage: python scripts/fetch-corpus.py [per-class count] [output path]
"""

import json
import sys
import urllib.request
from pathlib import Path

FILES = {
    "gpt-4-class": ("ChatGPT", "chatgpt", "1O1dEROw21KePNMF9ewlkXkkzL8Z-5qrN"),
    "claude-class": ("Claude", "claude", "1sifL_hsFiSDKZgnEeahiT20wPW8NDmRG"),
    "grok-class": ("Grok", "grok", "1yUA-8RYYXIkSV2xMbUCqTU8o6F6LrEFg"),
    "gemini-class": ("Gemini", "gemini", "1dsvpXmLCNa4Gehd9jmantMNSDiw2eS4f"),
    "deepseek-class": ("DeepSeek", "deepseek", "1a31HZgMwppwXjzEiY1fj3VfhAco5RWhG"),
    "llama-class": ("Llama3.1-8b-it", "llama", "1JuT1UpCw6ijDIgYSa2JM1AmDcSTxrTLu"),
    "gemma-class": ("Gemma2-9b-it", "gemma", "1gw_z-XsUHSip71qkHdoM4SnpflwcM_g_"),
    "qwen-class": ("Qwen2.5-7b-it", "qwen", "1EnVOL4WhxU3-hFvPOEZ21moOeEyX5eSb"),
    "mistral-class": ("Mistral-7b-v3-it", "mistral", "1uIRtNvapwfmOWBhlknOP8rRvdExn5wNW"),
}

PER_CLASS = int(sys.argv[1]) if len(sys.argv) > 1 else 260
OUTPUT = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("data/corpus.jsonl")
RAW_DIR = Path("data/raw")


def ensure_raw(slug, file_id):
    path = RAW_DIR / f"{slug}.json"
    if path.exists() and path.stat().st_size > 1_000_000:
        return path
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    url = f"https://drive.usercontent.google.com/download?id={file_id}&export=download"
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=600) as resp, open(path, "wb") as out:
        while chunk := resp.read(1 << 20):
            out.write(chunk)
    return path


def valid_pairs(path):
    data = json.loads(path.read_text(encoding="utf-8"))
    pairs = []
    for conversation in data:
        prompt = response = None
        if isinstance(conversation, list):
            for turn in conversation:
                if not isinstance(turn, dict) or not isinstance(turn.get("content"), str):
                    continue
                if turn.get("role") == "user" and prompt is None:
                    prompt = turn["content"]
                elif turn.get("role") == "assistant":
                    response = turn["content"]
        if prompt and response and len(prompt.strip()) >= 10 and len(response.strip()) >= 200:
            pairs.append((prompt.strip(), response.strip()))
    return pairs


def main():
    lines = []
    for profile_id, (label, slug, file_id) in FILES.items():
        pairs = valid_pairs(ensure_raw(slug, file_id))
        if len(pairs) > PER_CLASS:
            step = len(pairs) / PER_CLASS
            picked = [pairs[int(i * step)] for i in range(PER_CLASS)]
        else:
            picked = pairs
        for prompt, response in picked:
            lines.append({"label": label, "profileId": profile_id, "prompt": prompt, "response": response})
        print(f"{label}: {len(picked)} samples (from {len(pairs)} valid)")
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text("\n".join(json.dumps(x, ensure_ascii=False) for x in lines) + "\n", encoding="utf-8")
    print(f"wrote {len(lines)} lines to {OUTPUT}")


if __name__ == "__main__":
    main()
