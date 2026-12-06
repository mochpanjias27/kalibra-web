"""Klasifikasi sentimen lokal (CPU) untuk pengumpul IKP.

Masukan  (stdin): JSON list of strings
Keluaran (stdout): JSON list of {"label": str, "score": float}

Model diunduh dari Hugging Face Hub sekali, lalu disimpan di cache Actions.
Tidak memakai kredit Inference Providers.
"""
import json
import os
import sys

from transformers import pipeline

MODEL = os.environ.get("HF_MODEL", "w11wo/indonesian-roberta-base-sentiment-classifier")


def main() -> None:
    texts = json.load(sys.stdin)
    if not texts:
        json.dump([], sys.stdout)
        return
    clf = pipeline("text-classification", model=MODEL, device=-1, truncation=True, max_length=128)
    out = clf([t[:480] for t in texts], batch_size=32)
    json.dump([{"label": o["label"], "score": round(float(o["score"]), 4)} for o in out], sys.stdout)


if __name__ == "__main__":
    main()
