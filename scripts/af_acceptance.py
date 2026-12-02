"""Business acceptance against the real local AF APIs, using labelled synthetic fixtures."""
import argparse
import json
import time
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://localhost:18082/api")
    parser.add_argument("--password", default="Af2026!")
    parser.add_argument("--with-agent", action="store_true")
    args = parser.parse_args()
    results, fixtures = [], {}
    suffix = uuid.uuid4().hex[:10]

    def request(path, token=None, body=None, method=None, expected=200, headers=None, raw=None):
        actual_headers = {"Content-Type": "application/json", **(headers or {})}
        if token:
            actual_headers["Authorization"] = "Bearer " + token
        data = raw if raw is not None else json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(args.base + path, data=data, method=method, headers=actual_headers)
        try:
            response = urllib.request.urlopen(req, timeout=190)
        except urllib.error.HTTPError as error:
            response = error
        status = response.code
        text = response.read().decode()
        allowed = (expected,) if isinstance(expected, int) else expected
        assert status in allowed, f"{method or 'GET'} {path}: expected {allowed}, got {status}: {text[:250]}"
        return json.loads(text) if text else None

    def check(name, action):
        start = time.monotonic()
        try:
            action()
            result = {"name": name, "passed": True}
        except Exception as error:
            result = {"name": name, "passed": False, "error": str(error)}
        result["seconds"] = round(time.monotonic() - start, 2)
        results.append(result)
        print(("PASS " if result["passed"] else "FAIL ") + name, flush=True)
        if not result["passed"]:
            print(result["error"], flush=True)

    admin = request("/af/login", body={"username": "professora", "password": args.password}, method="POST")["token"]
    learner = request("/af/login", body={"username": "colaborador", "password": args.password}, method="POST")["token"]
    check("Anonymous access rejected", lambda: request("/af/assessments", expected=401))
    check("Wrong password rejected", lambda: request("/af/login", body={"username": "professora", "password": "incorrect"}, method="POST", expected=401))
    check("Learner cannot read legacy personal data", lambda: request("/students", learner, expected=403))
    check("Learner cannot request model training", lambda: request("/af/training-jobs", learner, {}, "POST", expected=403))
    check("Incomplete assessment rejected", lambda: request("/af/assessments", learner, {"answers": {"java-1": 0}}, "POST", expected=400))

    def assessment():
        questions = request("/af/questionnaires/current", learner)
        assert len(questions) == 6 and all(set(q) == {"id", "competence", "text", "options"} for q in questions)
        answers = {"java-1": 0, "java-2": 1, "sql-1": 2, "sql-2": 0, "devops-1": 1, "devops-2": 2}
        result = request("/af/assessments", learner, {"answers": answers}, "POST")
        assert result["scores"] == {"java": 100, "sql": 100, "devops": 100}
        fixtures["assessmentId"] = result["id"]
        classification = request(f'/af/assessments/{result["id"]}/classification', learner, {}, "POST")
        assert classification["level"] in {"INICIANTE", "INTERMEDIARIO", "AVANCADO"}
        assert classification["modelVersion"] and 0 <= classification["confidence"] <= 1
        history = request("/af/assessments", learner)
        saved = next(x for x in history if x["id"] == result["id"])
        assert json.loads(saved["classification"])["modelVersion"] == classification["modelVersion"]
    check("Questionnaire, server scores, real ML and persisted history", assessment)
    check("Another user cannot classify a private assessment", lambda: request(f'/af/assessments/{fixtures["assessmentId"]}/classification', admin, expected=404))

    def enrollments():
        student = request("/students", admin, {"name": "Synthetic AF validation " + suffix}, "POST", 201)
        fixtures["studentId"] = student["id"]
        ids = []
        for index, grade in enumerate((10, 9, 8)):
            course = request("/courses", admin, {"name": f"AF validation {suffix} course {index+1}"}, "POST", 201)
            enrollment = request("/enrollments", admin, {"studentId": student["id"], "courseId": course["id"]}, "POST", 201)
            request(f'/enrollments/{enrollment["id"]}/complete', admin, {"grade": grade}, "POST")
            ids.append(enrollment["id"])
        fixtures["enrollmentId"] = ids[0]
        fixtures["courseIds"] = [x["id"] for x in request("/af/courses", admin) if suffix in x["name"]]
        assert len(fixtures["courseIds"]) == 3
        ranking = request(f'/ranking/students/{student["id"]}', admin)
        wallet = request(f'/students/{student["id"]}/wallet', admin)
        assert ranking["points"] == 270 and ranking["completedCourses"] == 3
        assert wallet["balance"] == 150
        badges = request(f'/students/{student["id"]}/achievements', admin)["badges"]
        assert all(badge["earnedAt"] for badge in badges)
    check("Student/course registration, enrollment, ranking, coins and three badges", enrollments)

    def idempotent_grade():
        request(f'/enrollments/{fixtures["enrollmentId"]}/complete', admin, {"grade": 10}, "POST")
        assert request(f'/students/{fixtures["studentId"]}/wallet', admin)["balance"] == 150
        assert request(f'/ranking/students/{fixtures["studentId"]}', admin)["points"] == 270
    check("Repeated completion does not duplicate coins or points", idempotent_grade)
    check("Out-of-range grade rejected", lambda: request(f'/enrollments/{fixtures["enrollmentId"]}/complete', admin, {"grade": 11}, "POST", 400))

    def rewards():
        catalog = request("/rewards", admin)
        reward = next(x for x in catalog if x["code"] == "mentoria")
        path = f'/students/{fixtures["studentId"]}/redemptions'
        body = {"rewardCode": reward["code"], "requestId": str(uuid.uuid4())}
        first = request(path, admin, body, "POST", 201)
        second = request(path, admin, body, "POST", 201)
        # PostgreSQL stores microseconds while the first in-memory Instant can
        # contain nanoseconds. Idempotency concerns identity and business effects.
        fields = ("requestId", "studentId", "rewardCode", "rewardName", "cost")
        assert all(first[key] == second[key] for key in fields), {"first": first, "second": second}
        first_time = datetime.fromisoformat(first["redeemedAt"].replace("Z", "+00:00"))
        second_time = datetime.fromisoformat(second["redeemedAt"].replace("Z", "+00:00"))
        assert abs(first_time - second_time) <= timedelta(microseconds=1)
        assert len(request(path, admin)) == 1
        assert request(f'/students/{fixtures["studentId"]}/wallet', admin)["balance"] == 0
        request(path, admin, {"rewardCode": "material-extra", "requestId": str(uuid.uuid4())}, "POST", 409)
    check("Reward catalog, idempotent redemption and insufficient-balance rejection", rewards)

    def upload(token, title, visibility, filename, content, expected=200):
        boundary = uuid.uuid4().hex
        data = b""
        for key, value in {"title": title, "visibility": visibility}.items():
            data += f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode()
        data += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode() + content + f'\r\n--{boundary}--\r\n'.encode()
        return request("/af/documents", token, method="POST", expected=expected, raw=data, headers={"Content-Type": "multipart/form-data; boundary=" + boundary})
    check("Unsupported document format rejected", lambda: upload(learner, "Invalid format", "PRIVATE", "invalid.exe", b"not a supported file", 400))
    check("Learner cannot publish institutional documents", lambda: upload(learner, "Unauthorized public file", "PUBLIC", "file.txt", b"synthetic text", 403))

    def private_document():
        result = upload(learner, "Synthetic private validation " + suffix, "PRIVATE", "private.txt", b"Private academic training policy. Java, SQL and DevOps learning requirements.")
        assert result["status"] == "INDEXED"
        fixtures["privateDocumentId"] = result["id"]
        assert any(x["id"] == result["id"] for x in request("/af/documents", learner))
        assert all(x["id"] != result["id"] for x in request("/af/documents", admin))
        request(f'/af/documents/{result["id"]}/index', admin, {}, "POST", 404)
        assert request(f'/af/documents/{result["id"]}/index', learner, {}, "POST")["status"] == "INDEXED"
    check("Private TXT persistence, ownership filtering and idempotent reindexing", private_document)

    def pdf_document():
        stream = b"BT /F1 12 Tf 72 720 Td (Synthetic institutional AF policy. Java and SQL learning.) Tj ET"
        objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>", b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", b"<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream"]
        data = b"%PDF-1.4\n"; offsets = []
        for index, obj in enumerate(objects, 1):
            offsets.append(len(data)); data += f"{index} 0 obj\n".encode() + obj + b"\nendobj\n"
        xref = len(data)
        data += b"xref\n0 6\n0000000000 65535 f \n" + b"".join(f"{offset:010d} 00000 n \n".encode() for offset in offsets)
        data += f"trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF".encode()
        result = upload(admin, "Synthetic institutional PDF " + suffix, "PUBLIC", "policy.pdf", data)
        assert result["status"] == "INDEXED"
        fixtures["publicDocumentId"] = result["id"]
        assert any(x["id"] == result["id"] for x in request("/af/documents", learner))
    check("PDF extraction, real embeddings and institutional visibility", pdf_document)

    def consent_and_tools():
        consent = request("/af/agent-consents", learner, {"scopes": ["read_assessments"]}, "POST")
        headers = {"X-AF-Service-Key": "af-local-service-key", "X-Consent-Id": consent["id"], "X-Request-Id": str(uuid.uuid4())}
        values = request("/af/tools/read_assessments", learner, {}, "POST", headers=headers)
        assert any(x["id"] == fixtures["assessmentId"] for x in values)
        request("/af/tools/create_plan", learner, {"courseIds": fixtures["courseIds"]}, "POST", 403, headers=headers)
        request("/af/tools/read_assessments", admin, {}, "POST", 403, headers=headers)
        request("/af/agent-consents/" + consent["id"], learner, method="DELETE")
        request("/af/tools/read_assessments", learner, {}, "POST", 403, headers=headers)
        audit = request("/af/audit", learner)
        assert any(x["outcome"] == "DENIED" and x["tool"] == "create_plan" for x in audit)
    check("Tool ownership, scopes, revocation and denied-action audit", consent_and_tools)

    if args.with_agent:
        def read_only_agent():
            consent = request("/af/agent-consents", learner, {"scopes": ["read_assessments", "list_courses"]}, "POST")
            before = len(request("/af/study-plans", learner))
            try:
                result = request("/af/guidance", learner, {"consentId": consent["id"], "savePlan": False, "question": "Use the read_assessments and list_courses tools to consult my real data. Summarize my competencies and suggest courses in Portuguese. Do not save a plan."}, "POST")
                assert result["toolCalls"] > 0 and result["answer"]
                assert len(request("/af/study-plans", learner)) == before
            finally:
                request("/af/agent-consents/" + consent["id"], learner, method="DELETE")
        check("Real Spring AI read-only tool calling without plan mutation", read_only_agent)

    def logout():
        temporary = request("/af/login", body={"username": "colaborador", "password": args.password}, method="POST")["token"]
        request("/af/logout", temporary, method="POST")
        request("/af/me", temporary, expected=401)
    check("Logout invalidates the session", logout)
    report = {"timestampUtc": datetime.now(timezone.utc).isoformat(), "base": args.base, "fixtures": fixtures, "checks": results,
              "passed": sum(x["passed"] for x in results), "failed": sum(not x["passed"] for x in results)}
    Path("artifacts").mkdir(exist_ok=True)
    Path("artifacts/af-acceptance.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps({"passed": report["passed"], "failed": report["failed"], "fixtures": fixtures}, indent=2), flush=True)
    if report["failed"]:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
