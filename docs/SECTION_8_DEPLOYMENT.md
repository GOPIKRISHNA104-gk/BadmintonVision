# SECTION 8 — DEPLOYMENT & SCALABILITY

## 8.1 Cloud Deployment Plan

### AWS Architecture (Recommended)

```
Region: ap-south-1 (Mumbai) or us-east-1

Compute:
  - ECS Fargate (CPU endpoints: auth, analytics)
  - EC2 g4dn.xlarge (GPU: inference pods, $0.526/hr spot)
  - EC2 g5.xlarge for heavy workloads ($1.006/hr on-demand)

Storage:
  - RDS PostgreSQL (db.t3.medium: $0.068/hr)
  - S3 (video storage, model weights)
  - ElastiCache Redis (cache.t3.small)

Networking:
  - ALB (Application Load Balancer) with WebSocket support
  - CloudFront CDN (static frontend)
  - VPC with private subnets for DB/cache

Monitoring:
  - CloudWatch (logs + metrics)
  - X-Ray (distributed tracing)
```

### GCP Alternative

```
Compute:
  - Cloud Run (CPU endpoints)
  - GKE with GPU node pool (NVIDIA T4)
  - Vertex AI (model serving — managed)

Storage:
  - Cloud SQL PostgreSQL
  - Cloud Storage (videos + weights)
  - Memorystore Redis
```

## 8.2 Docker Setup

```dockerfile
# Dockerfile

# Stage 1: Base with CUDA
FROM nvidia/cuda:12.2.0-runtime-ubuntu22.04 AS base

RUN apt-get update && apt-get install -y \
    python3.11 python3.11-pip python3.11-venv \
    libgl1-mesa-glx libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Stage 2: Dependencies
FROM base AS deps
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt

# Stage 3: Application
FROM deps AS app
COPY app/ ./app/
COPY models/ ./models/
COPY calibrations/ ./calibrations/

# Health check
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
    CMD curl -f http://localhost:8000/health || exit 1

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", \
     "--workers", "2", "--timeout-keep-alive", "65"]
```

```yaml
# docker-compose.yml

version: "3.9"

services:
  api:
    build: ./fastapi_backend
    ports:
      - "8000:8000"
    environment:
      - DATABASE_URL=postgresql+asyncpg://user:pass@db:5432/badminton
      - REDIS_URL=redis://redis:6379/0
      - MODEL_DIR=/app/models
      - CUDA_VISIBLE_DEVICES=0
    deploy:
      resources:
        reservations:
          devices:
            - driver: nvidia
              count: 1
              capabilities: [gpu]
    depends_on:
      - db
      - redis
    volumes:
      - model-weights:/app/models
      - video-storage:/app/videos

  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: user
      POSTGRES_PASSWORD: pass
      POSTGRES_DB: badminton
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    command: redis-server --maxmemory 256mb --maxmemory-policy allkeys-lru

  prometheus:
    image: prom/prometheus:latest
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3000:3000"
    depends_on:
      - prometheus

volumes:
  pgdata:
  model-weights:
  video-storage:
```

## 8.3 GPU Server Recommendations

| Tier | GPU | VRAM | Use Case | Cost (spot) |
|------|-----|------|----------|-------------|
| Dev | NVIDIA T4 | 16 GB | Development + small-scale | $0.13/hr |
| Prod (small) | NVIDIA A10G | 24 GB | Production single-stream | $0.53/hr |
| Prod (multi) | NVIDIA A100 | 40 GB | Multi-stream + training | $1.60/hr |
| Training | NVIDIA A100 80GB | 80 GB | Custom YOLO + LSTM training | $3.20/hr |

Recommended minimum production:
```
AWS g4dn.xlarge:
  - 1x NVIDIA T4 (16GB VRAM)
  - 4 vCPU, 16 GB RAM
  - Handles 2-3 concurrent video streams at 30 FPS
  - Cost: ~$380/mo (spot), ~$760/mo (on-demand)
```

## 8.4 Auto-Scaling Architecture

```yaml
# Kubernetes HPA (Horizontal Pod Autoscaler)

apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: badminton-api-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: badminton-api
  minReplicas: 1
  maxReplicas: 8
  metrics:
    # Scale on GPU utilization
    - type: Pods
      pods:
        metric:
          name: gpu_utilization
        target:
          type: AverageValue
          averageValue: "70"
    # Scale on request queue depth
    - type: Pods
      pods:
        metric:
          name: ws_active_connections
        target:
          type: AverageValue
          averageValue: "5"
    # Scale on CPU
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 75
```

## 8.5 Load Balancing Strategy

```
                  ┌──────────────┐
                  │   CloudFront │ ← static frontend (React)
                  └──────┬───────┘
                         │
                  ┌──────▼───────┐
                  │     ALB      │ ← TLS termination
                  │  (Layer 7)   │
                  └──────┬───────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
    ┌─────▼─────┐ ┌─────▼─────┐ ┌─────▼─────┐
    │  REST Pod │ │  REST Pod │ │   WS Pod  │
    │  (CPU)    │ │  (CPU)    │ │  (GPU)    │
    └───────────┘ └───────────┘ └───────────┘

Routing rules:
  - /api/v1/auth/*     → CPU pool (no GPU needed)
  - /api/v1/analytics/* → CPU pool
  - /api/v1/camera/*    → GPU pool (sticky sessions)
  - /api/v1/camera/ws/* → GPU pool (WebSocket — sticky, connection draining)
```

## 8.6 Monitoring Stack

```python
# app/middleware/metrics.py

from prometheus_client import Counter, Histogram, Gauge, generate_latest
from starlette.middleware.base import BaseHTTPMiddleware
import time

# Metrics
REQUEST_COUNT = Counter("http_requests_total", "Total requests", ["method", "endpoint", "status"])
REQUEST_LATENCY = Histogram("http_request_duration_seconds", "Request latency", ["endpoint"])
ACTIVE_WS = Gauge("ws_active_connections", "Active WebSocket connections")
FRAME_INFERENCE_MS = Histogram("frame_inference_ms", "Inference latency per frame",
                                buckets=[5, 10, 15, 20, 30, 50, 100, 200])
GPU_UTILIZATION = Gauge("gpu_utilization_percent", "GPU utilization")
GPU_MEMORY_USED = Gauge("gpu_memory_used_mb", "GPU memory used (MB)")
MODEL_PREDICTIONS = Counter("model_predictions_total", "Total model predictions", ["model", "class"])

class MetricsMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        start = time.perf_counter()
        response = await call_next(request)
        elapsed = time.perf_counter() - start

        endpoint = request.url.path
        REQUEST_COUNT.labels(request.method, endpoint, response.status_code).inc()
        REQUEST_LATENCY.labels(endpoint).observe(elapsed)
        return response
```

```yaml
# monitoring/prometheus.yml

global:
  scrape_interval: 15s

scrape_configs:
  - job_name: "badminton-api"
    static_configs:
      - targets: ["api:8000"]
    metrics_path: "/metrics"
```

## 8.7 Logging System

```python
# app/core/logging_config.py

import logging
import json
from datetime import datetime

class JSONFormatter(logging.Formatter):
    def format(self, record):
        return json.dumps({
            "timestamp": datetime.utcnow().isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "module": record.module,
            "function": record.funcName,
            "line": record.lineno,
        })

def configure_logging(log_level: str = "INFO"):
    handler = logging.StreamHandler()
    handler.setFormatter(JSONFormatter())
    
    root = logging.getLogger()
    root.setLevel(log_level)
    root.addHandler(handler)
    
    # Silence noisy libraries
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
```

## 8.8 Model Update Strategy

```
Zero-downtime model update flow:

1. Upload new weights to S3 (versioned)
2. Trigger model reload endpoint (admin-only):
   POST /api/v1/admin/models/reload
   {
     "model": "yolo_detector",
     "version": "v1.2.0",
     "s3_path": "s3://badminton-models/v1.2.0/yolov8m.onnx"
   }

3. Server downloads weights to local cache
4. Loads new model into separate memory slot
5. Runs validation inference on test frames
6. If validation passes: atomic swap (old → new)
7. Old model memory freed after active sessions drain
8. Log version change + alert Slack

Rollback:
  POST /api/v1/admin/models/rollback
  {"model": "yolo_detector", "version": "v1.1.0"}
```

## 8.9 CI/CD Plan

```yaml
# .github/workflows/deploy.yml

name: Deploy BadmintonVision
on:
  push:
    branches: [main]
    paths:
      - "fastapi_backend/**"
      - "models/**"

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Setup Python
        uses: actions/setup-python@v5
        with:
          python-version: "3.11"
      - name: Install deps
        run: pip install -r fastapi_backend/requirements.txt
      - name: Run tests
        run: pytest fastapi_backend/tests/ -v --cov=app --cov-report=xml
      - name: Lint
        run: ruff check fastapi_backend/app/

  build:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build Docker image
        run: docker build -t badminton-api:${{ github.sha }} fastapi_backend/
      - name: Push to ECR
        run: |
          aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_URI
          docker tag badminton-api:${{ github.sha }} $ECR_URI:${{ github.sha }}
          docker push $ECR_URI:${{ github.sha }}

  deploy:
    needs: build
    runs-on: ubuntu-latest
    steps:
      - name: Update ECS service
        run: |
          aws ecs update-service \
            --cluster badminton-prod \
            --service badminton-api \
            --force-new-deployment
```

## 8.10 Security Hardening

| Area | Implementation |
|------|---------------|
| **API Auth** | JWT with refresh tokens, 15-min access + 7-day refresh |
| **Rate Limiting** | 100 req/min per IP (auth), 10 req/min (video upload) |
| **Input Validation** | Pydantic v2 strict mode, file type verification |
| **Video Upload** | Max 500MB, virus scan (ClamAV), MIME type check |
| **Model Endpoints** | Admin-only role, API key + JWT double auth |
| **Database** | Parameterized queries (SQLAlchemy), connection pooling |
| **Secrets** | AWS Secrets Manager / HashiCorp Vault |
| **Network** | VPC, private subnets for DB/Redis, security groups |
| **TLS** | TLS 1.3, HSTS, certificate auto-renewal (Let's Encrypt) |
| **CORS** | Strict origin whitelist, no wildcard in production |
| **Dependencies** | Dependabot, `pip-audit` in CI |
| **Container** | Non-root user, read-only filesystem, no shell |
