"""End-to-end acceptance checks against the real Compose services (standard library)."""
import argparse
import concurrent.futures
import json
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path


def call(base, path, token=None, body=None, method=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(base + path, data=json.dumps(body).encode() if body is not None else None,
                                     headers=headers, method=method)
    with urllib.request.urlopen(request, timeout=190) as response:
        text = response.read()
        return json.loads(text) if text else None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://localhost:18082/api")
    parser.add_argument("--password", default="Af2026!")
    parser.add_argument("--load", action="store_true", help="300 simultaneous classification requests")
    args = parser.parse_args()
    login = call(args.base, "/af/login", body={"username": "professora", "password": args.password}, method="POST")
    token = login["token"]
    answers = {"java-1": 0, "java-2": 1, "sql-1": 2, "sql-2": 0, "devops-1": 1, "devops-2": 2}
    assessment = call(args.base, "/af/assessments", token, {"answers": answers}, "POST")
    assert assessment["scores"] == {"java": 100, "sql": 100, "devops": 100}
    path = f'/af/assessments/{assessment["id"]}/classification'
    classification = call(args.base, path, token, {}, "POST")
    assert classification["modelVersion"] and classification["level"]
    job = call(args.base, "/af/training-jobs", token, {}, "POST")
    deadline = time.monotonic() + 90
    while time.monotonic() < deadline:
        job = call(args.base, "/af/training-jobs/" + job["id"], token)
        if job["status"] in ("SUCCEEDED", "FAILED"):
            break
        time.sleep(1)
    assert job["status"] == "SUCCEEDED", job
    consent = call(args.base, "/af/agent-consents", token, {"scopes": ["read_assessments"]}, "POST")
    call(args.base, "/af/agent-consents/" + consent["id"], token, method="DELETE")
    try:
        call(args.base, "/af/guidance", token, {"consentId": consent["id"], "question": "Crie um plano"}, "POST")
        raise AssertionError("Revoked consent was accepted")
    except urllib.error.HTTPError as error:
        assert error.code == 403
    report = {"classification": classification, "training": job["status"], "revokedConsentRejected": True}
    if args.load:
        # Warm up: model cold starts and model downloads are reported separately.
        for _ in range(5):
            call(args.base, path, token)
        import threading
        barrier = threading.Barrier(300)
        def query(index):
            barrier.wait(timeout=60)
            start = time.perf_counter()
            try:
                call(args.base, path, token)
                return (time.perf_counter() - start) * 1000, True
            except Exception:
                return (time.perf_counter() - start) * 1000, False
        with concurrent.futures.ThreadPoolExecutor(max_workers=300) as pool:
            samples = list(pool.map(query, range(300)))
        times = sorted(value for value, ok in samples)
        p95 = times[int(len(times) * .95) - 1]
        report["load"] = {"concurrentUsers": 300, "requests": 300, "p95Ms": round(p95, 2),
                          "errors": sum(not ok for _, ok in samples), "meanMs": round(statistics.mean(times), 2),
                          "pass": p95 <= 2000 and all(ok for _, ok in samples),
                          "scope": "One authenticated user, simultaneous GET through Nginx -> Core -> FastAPI, warmed model; local burst, not sustained capacity certification."}
    Path("artifacts").mkdir(exist_ok=True)
    Path("artifacts/af-smoke.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(report, indent=2, ensure_ascii=False))
    if args.load and not report["load"]["pass"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
