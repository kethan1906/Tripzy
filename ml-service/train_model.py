"""
Generate the synthetic crowd dataset and train the crowd-level classifier.

There is no real crowd data behind this model. The generator below encodes plausible patterns (daytime
peaks, busier weekends, seasons, weather) plus noise, and the reported accuracy only says how well the
model recovers those rules on held-out synthetic rows.
"""

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

from features import CATEGORICAL, FEATURES, NUMERIC, make_row

BASE_DIR = Path(__file__).resolve().parent
DATASET_PATH = BASE_DIR / "data" / "crowd_dataset.csv"
MODEL_PATH = BASE_DIR / "models" / "crowd_model.joblib"
METADATA_PATH = BASE_DIR / "models" / "metadata.json"
SEED = 42

# base crowd, weekend boost, holiday boost (all on a 0-1 scale)
LOCATION_TYPES = {
    "tourist_spot": (0.70, 0.20, 0.25),
    "museum": (0.55, 0.25, 0.30),
    "market": (0.50, 0.15, 0.10),
    "restaurant": (0.40, 0.30, 0.20),
    "park": (0.30, 0.35, 0.20),
    "transport_hub": (0.60, 0.10, 0.25),
    "beach": (0.35, 0.40, 0.35),
    "shopping_mall": (0.50, 0.30, 0.35),
}
LOCATIONS = [
    "Paris", "Tokyo", "New York", "London", "Rome", "Barcelona", "Singapore", "Dubai",
    "Mumbai", "Delhi", "Hyderabad", "Bangkok", "Sydney", "Amsterdam", "Istanbul",
]
WEATHER = ["clear", "clouds", "rain", "snow", "fog"]
HOUR_FACTOR = [0.05, 0.03, 0.02, 0.02, 0.05, 0.10, 0.20, 0.40, 0.55, 0.70, 0.85, 0.90,
               0.95, 1.00, 0.95, 0.90, 0.85, 0.90, 0.80, 0.70, 0.55, 0.40, 0.25, 0.12]
MONTH_FACTOR = [0.60, 0.65, 0.75, 0.85, 0.95, 1.00, 1.00, 0.98, 0.88, 0.80, 0.70, 0.90]


def crowd_score(row: dict, rng: np.random.Generator) -> float:
    """The rule the model has to learn: a 0-100 score with random noise."""
    base, weekend_boost, holiday_boost = LOCATION_TYPES[row["location_type"]]
    hour_factor = HOUR_FACTOR[row["hour"]]
    score = base * 100 * hour_factor
    if row["is_weekend"]:
        score += weekend_boost * 100 * hour_factor
    elif row["day_of_week"] == 4 and row["hour"] >= 16:
        score += 10 * hour_factor
    score *= MONTH_FACTOR[row["month"] - 1]
    if row["is_holiday"]:
        score += holiday_boost * 100 * hour_factor
    if row["weather"] in ("rain", "snow") and row["location_type"] in ("park", "beach", "tourist_spot"):
        score *= 0.6
    elif row["weather"] == "clear" and row["location_type"] in ("park", "beach"):
        score *= 1.2
    if row["has_event"]:
        score += rng.uniform(10, 30) * hour_factor
    return float(np.clip(score + rng.normal(0, 6), 0, 100))


def level_for(score: float) -> str:
    return "low" if score < 35 else "medium" if score < 60 else "high"


def generate_dataset(n_samples: int = 8000, seed: int = SEED) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    start = datetime(2024, 1, 1)
    rows = []
    for _ in range(n_samples):
        row = make_row(
            start + timedelta(hours=int(rng.integers(0, 731 * 24))),
            location=str(rng.choice(LOCATIONS)),
            location_type=str(rng.choice(list(LOCATION_TYPES))),
            weather=str(rng.choice(WEATHER)),
            temperature=round(float(rng.uniform(0, 40)), 1),
            humidity=round(float(rng.uniform(20, 95)), 1),
            is_holiday=bool(rng.random() < 0.08),
            has_event=bool(rng.random() < 0.05),
        )
        score = crowd_score(row, rng)
        rows.append({**row, "crowd_score": round(score, 2), "crowd_level": level_for(score)})
    return pd.DataFrame(rows)


def build_pipeline() -> Pipeline:
    """Encoding lives inside the pipeline; unseen categories are ignored instead of mapped to a wrong one."""
    return Pipeline([
        ("encode", ColumnTransformer(
            [("categories", OneHotEncoder(handle_unknown="ignore"), CATEGORICAL)], remainder="passthrough"
        )),
        ("model", RandomForestClassifier(
            n_estimators=120, max_depth=14, min_samples_leaf=3, class_weight="balanced", random_state=SEED, n_jobs=-1
        )),
    ])


def main() -> None:
    df = generate_dataset()
    x_train, x_test, y_train, y_test = train_test_split(
        df[FEATURES], df["crowd_level"], test_size=0.2, random_state=SEED, stratify=df["crowd_level"]
    )
    pipeline = build_pipeline().fit(x_train, y_train)
    predicted = pipeline.predict(x_test)
    accuracy = accuracy_score(y_test, predicted)
    majority = float(y_test.value_counts(normalize=True).max())
    print(classification_report(y_test, predicted))
    print(f"Accuracy {accuracy:.3f} (always guessing the most common level: {majority:.3f})")

    pipeline.set_params(model__n_jobs=1)  # single rows are faster without a thread pool
    DATASET_PATH.parent.mkdir(exist_ok=True)
    MODEL_PATH.parent.mkdir(exist_ok=True)
    df.to_csv(DATASET_PATH, index=False)
    joblib.dump(pipeline, MODEL_PATH, compress=3)
    METADATA_PATH.write_text(json.dumps({
        "model_type": "RandomForestClassifier",
        "accuracy": round(float(accuracy), 4),
        "majority_baseline": round(majority, 4),
        "data": "synthetic",
        "n_samples": len(df),
        "features": NUMERIC + CATEGORICAL,
        "location_types": sorted(LOCATION_TYPES),
        "weather_types": sorted(WEATHER),
        "locations": sorted(LOCATIONS),
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }, indent=2) + "\n")
    print(f"Saved {MODEL_PATH.relative_to(BASE_DIR)} and {METADATA_PATH.relative_to(BASE_DIR)}")


if __name__ == "__main__":
    main()
