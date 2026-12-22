"""Feature definitions shared by training and serving, so both always build the same columns."""

from datetime import datetime

import pandas as pd

NUMERIC = ["hour", "day_of_week", "month", "is_weekend", "is_holiday", "has_event", "temperature", "humidity"]
CATEGORICAL = ["location_type", "weather", "location"]
FEATURES = NUMERIC + CATEGORICAL


def make_row(when: datetime, *, location: str, location_type: str, weather: str,
             temperature: float, humidity: float, is_holiday: bool, has_event: bool) -> dict:
    """One model input for a visit at `when` (local time at the destination)."""
    return {
        "hour": when.hour,
        "day_of_week": when.weekday(),
        "month": when.month,
        "is_weekend": int(when.weekday() >= 5),
        "is_holiday": int(is_holiday),
        "has_event": int(has_event),
        "temperature": temperature,
        "humidity": humidity,
        "location_type": location_type,
        "weather": weather,
        "location": location,
    }


def to_frame(rows: list[dict]) -> pd.DataFrame:
    return pd.DataFrame(rows, columns=FEATURES)
