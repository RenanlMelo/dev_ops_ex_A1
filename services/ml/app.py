import hmac
import os
import time
from contextlib import asynccontextmanager
from typing import Annotated, Literal

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field
from prometheus_client import CONTENT_TYPE_LATEST, Histogram, generate_latest
import engine

LATENCY = Histogram("af_ml_classification_seconds", "Classification latency")


@asynccontextmanager
async def lifespan(application):
    engine.initialize()
    yield


def authorized(x_af_service_key: Annotated[str, Header()]):
    if not hmac.compare_digest(x_af_service_key, os.environ.get("AF_SERVICE_KEY", "af-local-service-key")):
        raise HTTPException(403, "Service not authorized")


class Scores(BaseModel):
    model_config = ConfigDict(extra="forbid")
    java: float = Field(ge=0, le=100, allow_inf_nan=False)
    sql: float = Field(ge=0, le=100, allow_inf_nan=False)
    devops: float = Field(ge=0, le=100, allow_inf_nan=False)


class Classification(BaseModel):
    model_config = ConfigDict(extra="forbid")
    schemaVersion: Literal[1]
    scores: Scores


app = FastAPI(title="AF Competence ML", lifespan=lifespan, docs_url=None, redoc_url=None)


@app.get("/health")
async def health():
    metadata, _ = engine.current()
    return {"status": "UP", "modelVersion": metadata["modelVersion"]}


@app.get("/metrics")
async def metrics():
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/classifications", dependencies=[Depends(authorized)])
async def classify(body: Classification):
    # Small, CPU-only inference; training runs in another process/container.
    started = time.perf_counter()
    try:
        return engine.classify(body.scores.model_dump())
    finally:
        LATENCY.observe(time.perf_counter() - started)
