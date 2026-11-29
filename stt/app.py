"""AshaVaani speech-to-text service: faster-whisper on CPU.

Audio is processed in memory/temp files and never stored. Internal service: only the AshaVaani API calls it.
"""
import os
import tempfile
import threading
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.concurrency import run_in_threadpool
from faster_whisper import WhisperModel

MODEL_NAME = os.environ.get("WHISPER_MODEL", "small")
MAX_BYTES = 15 * 1024 * 1024
INDIC_DIR = Path(os.environ.get("INDIC_DIR", "/indic"))

# Language-specialised checkpoints (IIT Madras Speech Lab fine-tunes, converted at build time).
# Loaded lazily on first use so RAM is only spent on languages actually spoken.
INDIC = {lang: INDIC_DIR / lang for lang in ("hi", "te") if (INDIC_DIR / lang / "model.bin").exists()}
models: dict[str, WhisperModel] = {"general": WhisperModel(MODEL_NAME, device="cpu", compute_type="int8")}
lock = threading.Lock()


def model_for(lang: str | None) -> tuple[WhisperModel, bool]:
    """Returns (model, is_finetuned). Call with `lock` held."""
    if lang in INDIC:
        if lang not in models:
            models[lang] = WhisperModel(str(INDIC[lang]), device="cpu", compute_type="int8")
        return models[lang], True
    return models["general"], False

# Indian languages Whisper supports; others fall back to auto-detection.
SUPPORTED = {"en", "hi", "te", "ta", "bn", "mr", "kn", "ml", "gu", "pa", "ur", "as", "ne", "sa", "sd"}

# Domain vocabulary passed as Whisper "hotwords": biases recognition toward ASHA visit terms in noise.
# (A sentence-style initial_prompt was tested and rejected: in heavy noise Whisper copies the prompt into the transcript.)
HOTWORDS = {
    "en": "houses households children vaccination immunisation pregnant antenatal referred health centre PHC",
    "hi": "घर घरों बच्चे बच्चों टीका टीकाकरण गर्भवती रेफर स्वास्थ्य केंद्र",
    "te": "ఇళ్లు ఇళ్లకు పిల్లలు పిల్లలకు టీకా వ్యాక్సిన్ గర్భిణి రిఫర్ ఆరోగ్య కేంద్రం",
}

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.get("/health")
def health():
    return {"status": "ok", "model": MODEL_NAME, "indic": sorted(INDIC)}


def _transcribe(audio: bytes, lang: str | None):
    with tempfile.NamedTemporaryFile(suffix=".audio") as f:
        f.write(audio)
        f.flush()
        with lock:
            model, finetuned = model_for(lang)
            segments, info = model.transcribe(
                f.name,
                language=lang,
                beam_size=5,
                # Voice-activity detection drops noise-only stretches (prevents hallucinated text in loud places);
                # a lower threshold keeps quiet speech.
                vad_filter=True,
                vad_parameters={"threshold": 0.35, "min_silence_duration_ms": 500, "speech_pad_ms": 300},
                hotwords=HOTWORDS.get(lang or ""),
                condition_on_previous_text=False,
                # The Indic fine-tunes were trained without timestamp tokens.
                without_timestamps=finetuned,
                no_speech_threshold=0.6,
            )
            text = " ".join(s.text.strip() for s in segments).strip()
    return {"text": text, "language": lang or info.language, "durationSeconds": round(info.duration, 1), "model": f"indic-{lang}" if finetuned else MODEL_NAME}


@app.post("/transcribe")
async def transcribe(request: Request, language: str = Query("en", max_length=12)):
    audio = await request.body()
    if not audio:
        raise HTTPException(400, "No audio received")
    if len(audio) > MAX_BYTES:
        raise HTTPException(413, "Recording too large")
    lang = language.split("-")[0].lower()
    try:
        return await run_in_threadpool(_transcribe, audio, lang if lang in SUPPORTED else None)
    except Exception as exc:  # undecodable audio etc.; log the type only, never audio details
        print(f"transcription failed: {type(exc).__name__}", flush=True)
        raise HTTPException(422, "Audio could not be decoded")
