"""Real Ollama/RAG/tool-calling integration; no generated result is substituted by a stub."""
import json
import time
import urllib.request
import uuid
from pathlib import Path
from af_smoke import call


def main():
    base = "http://localhost:18082/api"
    token = call(base, "/af/login", body={"username": "professora", "password": "Af2026!"}, method="POST")["token"]
    boundary = uuid.uuid4().hex
    content = Path("docs/af/exemplo-politica.txt").read_text(encoding="utf-8")
    fields = {"title": "Política acadêmica privada — teste de integração", "visibility": "PRIVATE"}
    body = b""
    for name, value in fields.items():
        body += f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode()
    body += f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="politica.txt"\r\nContent-Type: text/plain\r\n\r\n{content}\r\n--{boundary}--\r\n'.encode()
    request = urllib.request.Request(base + "/af/documents", data=body, headers={"Authorization": "Bearer " + token, "Content-Type": "multipart/form-data; boundary=" + boundary})
    with urllib.request.urlopen(request, timeout=190) as response:
        document = json.load(response)
    assert document["status"] == "INDEXED", document
    started = time.monotonic()
    recommendation = call(base, "/af/recommendations", token, {"question": "De acordo com a política de capacitação, quais cursos devo fazer para melhorar Java e SQL?"}, "POST")
    allowed = {item["id"] for item in call(base, "/af/documents", token)}
    assert recommendation["sources"] and all(source["documentId"] in allowed for source in recommendation["sources"]), recommendation
    other = call(base, "/af/login", body={"username": "colaborador", "password": "Af2026!"}, method="POST")["token"]
    foreign = call(base, "/af/recommendations", other, {"question": "Quais cursos a política privada recomenda para Java e SQL?"}, "POST")
    assert not any(source["documentId"] == document["id"] for source in foreign["sources"])
    other_allowed = {item["id"] for item in call(base, "/af/documents", other)}
    assert all(source["documentId"] in other_allowed for source in foreign["sources"])
    consent = call(base, "/af/agent-consents", token, {"scopes": ["read_assessments", "list_courses", "create_plan"]}, "POST")
    previous = call(base, "/af/study-plans", token)
    guidance = call(base, "/af/guidance", token, {"consentId": consent["id"], "savePlan": True, "question": "Consulte minhas avaliações e o catálogo. Crie e salve um plano de estudos com dois cursos do catálogo."}, "POST")
    plans = call(base, "/af/study-plans", token)
    assert guidance["toolCalls"] > 0, guidance
    assert len(plans) > len(previous), guidance
    previous_ids = {plan["id"] for plan in previous}
    new_plan = next(plan for plan in plans if plan["id"] not in previous_ids)
    saved = json.loads(new_plan["content"])
    catalog = {course["id"]: course["name"] for course in call(base, "/af/courses", token)}
    assert saved["courses"] and {course["id"] for course in saved["courses"]} == set(saved["courseIds"])
    assert all(catalog[course["id"]] == course["name"] for course in saved["courses"])
    call(base, "/af/agent-consents/" + consent["id"], token, method="DELETE")
    result = {"indexedDocument": document["id"], "recommendation": recommendation, "privateDocumentIsolated": True,
              "guidance": guidance, "newPlanSaved": True, "planCoursesConfirmedFromCatalog": True, "elapsedSeconds": round(time.monotonic() - started, 2)}
    Path("artifacts").mkdir(exist_ok=True)
    Path("artifacts/af-ai-smoke.json").write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(json.dumps(result, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
