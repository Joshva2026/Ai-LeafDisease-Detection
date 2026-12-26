# LeafGuard AI Backend - Production Dockerfile
# Multi-stage build with virtual environment for non-root user access

# Build stage
FROM python:3.12-slim AS builder

# Install system dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libgl1 \
    libglib2.0-0 \
    libfreetype6-dev \
    libpng-dev \
    pkg-config \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Create virtual environment at /opt/venv (accessible to all users)
RUN python -m venv /opt/venv

# Install Python dependencies into the virtual environment
COPY requirements.txt constraints-linux.txt ./
RUN /opt/venv/bin/pip install --no-cache-dir --upgrade pip && \
    /opt/venv/bin/pip install --no-cache-dir -r requirements.txt -c constraints-linux.txt

# Runtime stage
FROM python:3.12-slim

# Install runtime dependencies including curl for health check
RUN apt-get update && apt-get install -y --no-install-recommends \
    libgl1 \
    libglib2.0-0 \
    libfreetype6 \
    libpng16-16 \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy virtual environment from builder (accessible to all users)
COPY --from=builder /opt/venv /opt/venv

# Make virtual environment binaries available
ENV TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
ENV PATH="/opt/venv/bin:$PATH"

# Copy application code
COPY app.py account_storage.py images.py registry.py novelty.py lite.py inference_cam.py decision.py ./
COPY services/ services/
COPY routes/ routes/
COPY utils/ utils/
COPY registry/ registry/
COPY model/leaf_disease_model.keras model/class_names.json model/

# Create uploads directory
RUN mkdir -p uploads instance

# Create non-root user for security
RUN useradd --create-home --shell /bin/bash appuser && \
    chown appuser:appuser /app/uploads /app/instance
ENV DATABASE_PATH=/app/instance/accounts.db
USER appuser

# Expose port
EXPOSE 10000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD curl -f http://127.0.0.1:${PORT:-10000}/ready || exit 1

# Run with gunicorn (uses PORT env var at runtime)
CMD ["sh", "-c", "exec gunicorn --bind 0.0.0.0:${PORT:-10000} --workers 1 --threads 2 --timeout 120 app:app"]