# Stage 1: Build the React frontend
FROM node:22-slim AS frontend

WORKDIR /frontend

COPY app/frontend/package.json app/frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY app/frontend/ ./
RUN npm run build

# Stage 2: Runtime (FastAPI serves the API and the built frontend)
FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Create a non-root user
RUN groupadd -r poderbr && useradd -r -g poderbr poderbr

WORKDIR /app

COPY pyproject.toml README.md ./
COPY app/__init__.py ./app/__init__.py
# For production, lock files (like requirements.txt generated from uv) are
# strongly recommended.
RUN pip install --no-cache-dir .

COPY app/ ./app/
COPY alembic/ ./alembic/
COPY alembic.ini .
COPY scripts/ ./scripts/
COPY --from=frontend /frontend/dist ./app/frontend/dist

# Set permissions
RUN chown -R poderbr:poderbr /app

USER poderbr

# Render sets PORT (default 10000); locally it falls back to 8000.
ENV PORT=8000
EXPOSE 8000

# Basic healthcheck (uses Python, so the image needs no extra packages)
HEALTHCHECK --interval=30s --timeout=30s --start-period=10s --retries=3 \
  CMD python -c "import os, urllib.request; urllib.request.urlopen(f'http://localhost:{os.environ[\"PORT\"]}/health', timeout=5)" || exit 1

# Apply migrations, then start the API. --forwarded-allow-ips lets the rate
# limiter see each visitor's real IP behind the hosting provider's proxy.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --proxy-headers --forwarded-allow-ips='*'"]
