import pytest
from fastapi.testclient import TestClient

from main import app, metadata
from train_model import generate_dataset

client = TestClient(app)


def predict(**fields):
    return client.post("/predict/crowd", json={"location": "Paris", **fields})


def test_health_and_model_info():
    assert client.get("/health").json()["status"] == "healthy"
    info = client.get("/model/info").json()
    assert info["data"] == "synthetic"
    assert info["accuracy"] > info["majority_baseline"]


def test_weekend_afternoon_is_busier_than_night():
    busy = predict(datetime="2026-07-11T13:00:00").json()
    quiet = predict(datetime="2026-07-08T03:00:00").json()
    assert busy["level"] == "high"
    assert quiet["level"] == "low"
    assert busy["score"] > quiet["score"]


def test_rain_empties_the_park():
    at = {"datetime": "2026-06-14T14:00:00", "location_type": "park"}
    assert predict(weather="rain", **at).json()["score"] < predict(weather="clear", **at).json()["score"]


def test_peak_hours_are_in_the_daytime():
    peaks = predict(datetime="2026-07-11T03:00:00").json()["peak_hours"]
    assert len(peaks) == 3
    assert all(9 <= int(p[:2]) <= 19 for p in peaks)


def test_unknown_city_and_type_still_get_a_prediction():
    response = predict(location="Atlantis", location_type="volcano")
    assert response.status_code == 200


def test_batch_matches_single_predictions():
    requests = [{"location": "Tokyo", "datetime": f"2026-05-02T{h:02d}:00:00"} for h in (8, 13, 21)]
    batch = client.post("/predict/crowd/batch", json={"predictions": requests}).json()["results"]
    assert batch == [client.post("/predict/crowd", json=r).json() for r in requests]


def test_hourly_covers_the_day():
    body = client.get("/predict/crowd/hourly", params={"location": "Rome", "date": "2026-08-01"}).json()
    assert [p["time"] for p in body["predictions"]] == [f"{h:02d}:00" for h in range(24)]


@pytest.mark.parametrize("fields", [{"datetime": "yesterday"}, {"location": ""}, {"humidity": 400}])
def test_bad_input_is_rejected(fields):
    assert predict(**fields).status_code == 422


def test_dataset_is_reproducible():
    assert generate_dataset(50).equals(generate_dataset(50))
    assert set(generate_dataset(500)["crowd_level"]) <= {"low", "medium", "high"}
    assert set(metadata["locations"]) >= {"Hyderabad", "Mumbai", "Delhi"}
