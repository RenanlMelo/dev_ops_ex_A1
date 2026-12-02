"""Stop/restart only services belonging to this repository's AF Compose project."""
import argparse
import json
import subprocess
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path
from af_smoke import call


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--docker", default="docker")
    parser.add_argument("--include-ai", action="store_true", help="Also verify pending document persistence and recovery with AI stopped")
    args = parser.parse_args()
    base = "http://localhost:18082/api"
    token = call(base, "/af/login", body={"username": "professora", "password": "Af2026!"}, method="POST")["token"]
    assessments = call(base, "/af/assessments", token)
    assert assessments, "Execute af_smoke.py primeiro"
    report = {}
    def compose(*arguments):
        subprocess.run([args.docker, "compose", *arguments], check=True, stdout=subprocess.DEVNULL)
    def completed(job):
        for _ in range(90):
            result = call(base, "/af/training-jobs/" + job["id"], token)
            if result["status"] in ("SUCCEEDED", "FAILED"):
                assert result["status"] == "SUCCEEDED", result
                return
            time.sleep(1)
        raise AssertionError("Job did not complete")
    try:
        compose("stop", "ml")
        try:
            call(base, f'/af/assessments/{assessments[0]["id"]}/classification', token)
            raise AssertionError("Classification unexpectedly succeeded with ML stopped")
        except urllib.error.HTTPError as error:
            assert error.code == 503
        job = call(base, "/af/training-jobs", token, {}, "POST")
        assert job["status"] == "QUEUED"
        report["acceptedWithMlStopped"] = True
    finally:
        compose("start", "ml")
    completed(job)
    try:
        compose("stop", "rabbitmq")
        job = call(base, "/af/training-jobs", token, {}, "POST")
        time.sleep(4)
        assert call(base, "/af/training-jobs/" + job["id"], token)["status"] == "QUEUED"
        report["acceptedWithBrokerStopped"] = True
    finally:
        compose("start", "rabbitmq")
    completed(job)
    report["recoveredWithoutResubmission"] = True
    if args.include_ai:
        document = None
        try:
            compose("stop", "ai")
            boundary = uuid.uuid4().hex
            parts = {"title": "Synthetic AI outage recovery " + boundary[:8], "visibility": "PRIVATE"}
            payload = b""
            for key, value in parts.items():
                payload += f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
            payload += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="outage.txt"\r\nContent-Type: text/plain\r\n\r\nSynthetic academic Java and SQL training policy.\r\n--{boundary}--\r\n'.encode()
            request = urllib.request.Request(base + "/af/documents", data=payload, headers={"Authorization": "Bearer " + token, "Content-Type": "multipart/form-data; boundary=" + boundary})
            with urllib.request.urlopen(request, timeout=30) as response:
                document = json.load(response)
            assert document["status"] == "PENDING", document
            assert any(item["id"] == document["id"] for item in call(base, "/af/documents", token))
            report["documentPersistedWithAiStopped"] = True
            try:
                call(base, "/af/recommendations", token, {"question": "Quais cursos devo fazer?"}, "POST")
                raise AssertionError("RAG unexpectedly succeeded with AI stopped")
            except urllib.error.HTTPError as error:
                assert error.code == 503
            report["ragReturns503WhenAiStopped"] = True
        finally:
            compose("start", "ai")
        for _ in range(60):
            indexed = call(base, "/af/documents/" + document["id"] + "/index", token, {}, "POST")
            if indexed["status"] == "INDEXED":
                report["pendingDocumentIndexedAfterRecovery"] = True
                break
            time.sleep(1)
        assert report.get("pendingDocumentIndexedAfterRecovery"), "AI recovery did not complete pending index"
    Path("artifacts").mkdir(exist_ok=True)
    Path("artifacts/af-resilience.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
