# Stage 1: convert Indic fine-tuned Whisper checkpoints (needs torch + transformers; discarded afterwards).
FROM python:3.12-slim AS convert
ENV PIP_DEFAULT_TIMEOUT=120 PYTHONUNBUFFERED=1
RUN pip install --no-cache-dir --retries 10 torch --index-url https://download.pytorch.org/whl/cpu \
 && pip install --no-cache-dir --retries 10 "transformers>=4.46,<5" "ctranslate2==4.9.1" "huggingface_hub<1"
WORKDIR /build
COPY convert.py .
ARG INDIC_SIZE=small
RUN python convert.py ${INDIC_SIZE}

# Stage 2: runtime.
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 HF_HOME=/models PIP_DEFAULT_TIMEOUT=120
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir --retries 10 -r requirements.txt
# Bake the general model into the image so the first transcription is not a 500 MB download.
ARG WHISPER_MODEL=small
ENV WHISPER_MODEL=${WHISPER_MODEL}
RUN python -c "import os; from faster_whisper import WhisperModel; WhisperModel(os.environ['WHISPER_MODEL'], device='cpu', compute_type='int8')"
COPY --from=convert /out /indic
COPY app.py .
EXPOSE 8000
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8000"]
