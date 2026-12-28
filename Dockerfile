# DOMINARIA · Single-container FastAPI + Vanilla 3D Web App.
#
#   docker compose up --build   ->  http://localhost:8000
FROM public.ecr.aws/docker/library/python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY api/requirements.txt api/requirements.txt
RUN pip install -r api/requirements.txt

COPY params.yaml ./
COPY api/ api/
COPY src/ src/
COPY web/ web/

RUN useradd --create-home --uid 1000 appuser \
    && mkdir -p /app/var /app/data /app/artifacts \
    && chown -R appuser /app/var /app/data /app/artifacts
USER appuser

ENV PORT=8000
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\", \"8000\")}/health', timeout=4)"

CMD ["sh", "-c", "uvicorn api.main:app --host 0.0.0.0 --port ${PORT}"]
