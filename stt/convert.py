"""Build-time: convert IIT Madras Speech Lab's Indic fine-tuned Whisper checkpoints (Apache-2.0) to CTranslate2 int8.

Usage: python convert.py <small|medium>  ->  /out/<lang>/ (model.bin, vocabulary, tokenizer.json, preprocessor_config.json)
"""
import shutil
import sys
from pathlib import Path

import ctranslate2
from huggingface_hub import snapshot_download
from transformers import WhisperTokenizerFast

SIZE = sys.argv[1] if len(sys.argv) > 1 else "small"
REPOS = {"hi": f"vasista22/whisper-hindi-{SIZE}", "te": f"vasista22/whisper-telugu-{SIZE}"}

for lang, repo in REPOS.items():
    src = Path(snapshot_download(repo, allow_patterns=["*.json", "*.txt", "pytorch_model.bin"], local_dir=f"/src/{lang}"))
    out = Path(f"/out/{lang}")
    ctranslate2.converters.TransformersConverter(str(src), copy_files=["preprocessor_config.json"]).convert(str(out), quantization="int8", force=True)
    # The repos ship vocab.json/merges.txt only; faster-whisper needs tokenizer.json next to the model.
    WhisperTokenizerFast.from_pretrained(str(src)).save_pretrained(f"/tmp/tok-{lang}")
    shutil.copy(f"/tmp/tok-{lang}/tokenizer.json", out / "tokenizer.json")
    shutil.rmtree(src)
    print(f"converted {repo} -> {out}", flush=True)
