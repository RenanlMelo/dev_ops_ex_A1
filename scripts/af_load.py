"""300 distinct authenticated users. Disposable fixtures are removed by their generated UUIDs."""
import argparse
import concurrent.futures
import hashlib
import json
import secrets
import subprocess
import threading
import time
import uuid
from pathlib import Path
from af_smoke import call


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--docker", default="docker")
    parser.add_argument("--rounds", type=int, default=3)
    args = parser.parse_args()
    if args.rounds < 1 or args.rounds > 10:
        raise SystemExit("Use 1–10 rounds")
    base = "http://localhost:18082/api"
    fixtures = [(str(uuid.uuid4()), secrets.token_hex(32), str(uuid.uuid4())) for _ in range(300)]
    expires = int(time.time() * 1000) + 900_000
    timestamp = int(time.time() * 1000)
    statements = ["BEGIN;"]
    for owner, token, assessment in fixtures:
        # The password has a valid hash encoding but no known plaintext; sessions
        # are fixture data. The real HTTP authentication/ownership checks still run.
        impossible_password = "0" * 32 + ":" + secrets.token_hex(32)
        digest = hashlib.sha256(token.encode()).hexdigest()
        statements.extend([
            f"INSERT INTO af_account VALUES ('{owner}','bench-{owner}','Synthetic benchmark user','{impossible_password}','LEARNER',NULL);",
            f"INSERT INTO af_session VALUES ('{digest}','{owner}',{expires});",
            f"INSERT INTO af_assessment (id,owner_id,scores,created_at) VALUES ('{assessment}','{owner}','{{\"java\":50,\"sql\":100,\"devops\":0}}',{timestamp});"])
    statements.append("COMMIT;")
    def sql(text):
        subprocess.run([args.docker, "compose", "exec", "-T", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-U", "af_core", "-d", "af_core"], input=text,
                       text=True, encoding="utf-8", check=True, stdout=subprocess.DEVNULL)
    samples = []
    barrier = threading.Barrier(300)
    def query(fixture):
        owner, token, assessment = fixture
        local = []
        for _ in range(args.rounds):
            barrier.wait(timeout=90)
            start = time.perf_counter()
            try:
                call(base, f"/af/assessments/{assessment}/classification", token)
                local.append(((time.perf_counter() - start) * 1000, True))
            except Exception:
                local.append(((time.perf_counter() - start) * 1000, False))
        return local
    try:
        sql("\n".join(statements))
        for owner, token, assessment in fixtures[:5]:
            call(base, f"/af/assessments/{assessment}/classification", token)
        with concurrent.futures.ThreadPoolExecutor(max_workers=300) as pool:
            for values in pool.map(query, fixtures):
                samples.extend(values)
    finally:
        # Only UUIDs and session hashes generated in this invocation are touched.
        owners = ",".join("'" + owner + "'" for owner, _, _ in fixtures)
        assessments = ",".join("'" + value + "'" for _, _, value in fixtures)
        tokens = ",".join("'" + hashlib.sha256(token.encode()).hexdigest() + "'" for _, token, _ in fixtures)
        sql(f"BEGIN; DELETE FROM af_assessment WHERE id IN ({assessments}) AND owner_id IN ({owners}); DELETE FROM af_session WHERE token_hash IN ({tokens}); DELETE FROM af_account WHERE id IN ({owners}) AND username LIKE 'bench-%'; COMMIT;")
    times = sorted(value for value, ok in samples)
    p95 = times[int(len(times) * .95) - 1]
    report = {"authenticatedUsers": 300, "concurrency": 300, "requests": len(samples), "rounds": args.rounds,
              "p95Ms": round(p95, 2), "errors": sum(not ok for _, ok in samples),
              "pass": p95 <= 2000 and all(ok for _, ok in samples),
              "scope": "Three synchronized local bursts, distinct authenticated users and owned assessments, Nginx -> Core -> FastAPI; warmed model; not a sustained-load capacity certification."}
    Path("artifacts").mkdir(exist_ok=True)
    Path("artifacts/af-load.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    if not report["pass"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
