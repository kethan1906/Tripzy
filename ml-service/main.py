"""Tripzy ML service: crowd-level predictions over HTTP."""

import json
from datetime import date as Date, datetime

import joblib
from fastapi import FastAPI
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from features import make_row, to_frame
from train_model import METADATA_PATH, MODEL_PATH

LEVEL_SCORES = {"low": 20, "medium": 55, "high": 85}

# Loaded at import: the service is useless without its model, so a missing file should stop it starting.
model = joblib.load(MODEL_PATH)
metadata = json.loads(METADATA_PATH.read_text())

app = FastAPI(
    title="Tripzy ML Service",
    description="Crowd-level predictions from a model trained on synthetic data.",
    version="2.0.0",
)


class CrowdRequest(BaseModel):
    location: str = Field(min_length=1, max_length=100, examples=["Paris"])
    datetime: str | None = Field(None, description="Local time at the destination, ISO 8601", examples=["2026-12-20T14:00:00"])
    location_type: str = Field("tourist_spot", examples=metadata["location_types"])
    weather: str = Field("clear", examples=metadata["weather_types"])
    temperature: float = Field(22.0, ge=-60, le=60)
    humidity: float = Field(65.0, ge=0, le=100)
    is_holiday: bool = False
    has_event: bool = False


class CrowdResponse(BaseModel):
    level: str
    score: float = Field(description="0-100, the probability-weighted mean of the level scores")
    confidence: float
    peak_hours: list[str]


class BatchRequest(BaseModel):
    predictions: list[CrowdRequest] = Field(min_length=1, max_length=100)


def parse_time(value: str | None) -> datetime:
    """Read a local time. An offset is dropped: the hour given is the hour used. No value means now."""
    if not value:
        return datetime.now()
    return datetime.fromisoformat(value).replace(tzinfo=None)


def score_rows(rows: list[dict]) -> list[tuple[str, float, float]]:
    """(level, score, confidence) for each row, in one model call."""
    classes = list(model.classes_)
    results = []
    for probabilities in model.predict_proba(to_frame(rows)):
        best = int(probabilities.argmax())
        score = sum(LEVEL_SCORES[level] * p for level, p in zip(classes, probabilities))
        results.append((classes[best], round(float(score), 1), round(float(probabilities[best]), 3)))
    return results


def day_rows(request: CrowdRequest, when: datetime) -> list[dict]:
    context = request.model_dump(exclude={"datetime", "location"})
    return [make_row(when.replace(hour=hour), location=request.location.title(), **context) for hour in range(24)]


def predict_all(requests: list[CrowdRequest]) -> list[CrowdResponse]:
    """Score each request's whole day so its peak hours come from the model too."""
    times = [parse_time(r.datetime) for r in requests]
    scored = score_rows([row for r, when in zip(requests, times) for row in day_rows(r, when)])
    responses = []
    for i, when in enumerate(times):
        day = scored[i * 24:(i + 1) * 24]
        level, score, confidence = day[when.hour]
        busiest = sorted(range(24), key=lambda h: day[h][1], reverse=True)[:3]
        responses.append(CrowdResponse(
            level=level, score=score, confidence=confidence, peak_hours=[f"{h:02d}:00" for h in sorted(busiest)]
        ))
    return responses


@app.exception_handler(ValueError)
async def bad_value(_, exc: ValueError):
    return JSONResponse(status_code=422, content={"detail": str(exc)})


@app.get("/health")
def health():
    return {"status": "healthy", "model_accuracy": metadata["accuracy"]}


@app.get("/model/info")
def model_info():
    return metadata


@app.post("/predict/crowd", response_model=CrowdResponse)
def predict_crowd(request: CrowdRequest):
    return predict_all([request])[0]


@app.post("/predict/crowd/batch")
def predict_crowd_batch(request: BatchRequest) -> dict[str, list[CrowdResponse]]:
    return {"results": predict_all(request.predictions)}


@app.get("/predict/crowd/hourly")
def predict_hourly(location: str = "Paris", date: Date | None = None, location_type: str = "tourist_spot"):
    day = date or Date.today()
    request = CrowdRequest(location=location, location_type=location_type)
    scored = score_rows(day_rows(request, datetime.combine(day, datetime.min.time())))
    predictions = [{"time": f"{h:02d}:00", "level": level, "score": score} for h, (level, score, _) in enumerate(scored)]
    return {"location": location, "date": day.isoformat(), "predictions": predictions}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
