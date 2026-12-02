import json
import uuid
from types import SimpleNamespace
from unittest.mock import Mock
import pytest
from fastapi.testclient import TestClient
import engine
import worker
from app import app


@pytest.fixture(autouse=True)
def isolated_models(tmp_path, monkeypatch):
    monkeypatch.setattr(engine, "MODEL_DIR", tmp_path)
    monkeypatch.setattr(engine, "_cached", None)


def test_real_model_versions_are_idempotent_and_redelivery_does_not_roll_back_active_model():
    engine.initialize()
    first_id = str(uuid.uuid4())
    first = engine.train(first_id)
    second_id = str(uuid.uuid4())
    second = engine.train(second_id)
    assert engine.train(second_id) == second
    assert engine.train(first_id) == first
    assert 0 < first["accuracy"] <= 1
    assert first["holdoutSamples"] == 600
    assert engine.classify({"java": 100, "sql": 100, "devops": 100})["modelVersion"] == second["modelVersion"]
    assert engine.classify({"java": 0, "sql": 0, "devops": 0})["level"] == "INICIANTE"


def test_api_rejects_unauthorized_missing_and_out_of_range_features():
    with TestClient(app) as client:
        body = {"schemaVersion": 1, "scores": {"java": 50, "sql": 50, "devops": 50}}
        assert client.post("/classifications", json=body).status_code == 422
        headers = {"X-AF-Service-Key": "af-local-service-key"}
        assert client.post("/classifications", headers={"X-AF-Service-Key": "wrong"}, json=body).status_code == 403
        assert client.post("/classifications", headers=headers, json=body).status_code == 200
        body["scores"]["java"] = 101
        assert client.post("/classifications", headers=headers, json=body).status_code == 422


def test_worker_acknowledges_only_after_confirmed_result_and_retries_failures(monkeypatch):
    channel = Mock()
    event = {"jobId": str(uuid.uuid4()), "schemaVersion": 1, "datasetVersion": "synthetic-v1"}
    properties = SimpleNamespace(headers={})
    method = SimpleNamespace(delivery_tag=42)
    worker.consume(channel, method, properties, json.dumps(event).encode())
    assert channel.basic_publish.call_count == 2
    channel.basic_ack.assert_called_once_with(42)
    channel.reset_mock()
    monkeypatch.setattr(engine, "train", Mock(side_effect=RuntimeError("broken")))
    worker.consume(channel, method, properties, json.dumps(event).encode())
    assert channel.basic_publish.call_args.kwargs["routing_key"] == "retry"
    channel.basic_ack.assert_called_once_with(42)
    channel.reset_mock()
    worker.consume(channel, method, SimpleNamespace(headers={"af-attempt": 2}), json.dumps(event).encode())
    channel.basic_reject.assert_called_once_with(42, requeue=False)


def test_result_transport_failure_does_not_mark_training_failed_or_ack_original():
    channel = Mock()
    channel.basic_publish.side_effect = [None, RuntimeError("connection closed during result confirmation")]
    event = {"jobId": str(uuid.uuid4()), "schemaVersion": 1, "datasetVersion": "synthetic-v1"}
    with pytest.raises(RuntimeError):
        worker.consume(channel, SimpleNamespace(delivery_tag=42), SimpleNamespace(headers={}), json.dumps(event).encode())
    channel.basic_ack.assert_not_called()
    channel.basic_reject.assert_not_called()
    assert channel.basic_publish.call_count == 2
    assert json.loads(channel.basic_publish.call_args.kwargs["body"])["status"] == "SUCCEEDED"
