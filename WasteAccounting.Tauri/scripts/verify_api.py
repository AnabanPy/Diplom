#!/usr/bin/env python3
"""Проверка API, которое использует EcoDesk Tauri."""
import json
import sys
import urllib.error
import urllib.request

BASE = "http://178.57.217.79:8080/api/v1"
USERS = [
    ("operator@eco.local", "operator123", "operator"),
    ("chief@eco.local", "chief123", "chief"),
    ("ecologist@eco.local", "ecologist123", "ecologist"),
]


def req(method: str, path: str, token: str | None = None, body: dict | None = None):
    url = f"{BASE}/{path.lstrip('/')}"
    data = None
    headers = {"Accept": "application/json"}
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
            return resp.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw) if raw else None
        except json.JSONDecodeError:
            parsed = raw
        return e.code, parsed


def count_waste_types(token: str) -> int:
    total = 0
    page = 1
    while True:
        status, data = req("GET", f"core/waste-types?page={page}&page_size=500", token)
        if status != 200:
            raise RuntimeError(f"waste-types page {page}: HTTP {status} {data}")
        if isinstance(data, list):
            items = data
            total += len(items)
            if len(items) < 500:
                break
            page += 1
            continue
        items = data.get("items") or []
        total += len(items)
        reported = data.get("total")
        if reported is not None and total >= reported:
            break
        if len(items) < 500:
            break
        page += 1
        if page > 30:
            break
    return total


def main() -> int:
    errors: list[str] = []
    ok: list[str] = []

    status, health = req("GET", "core/health")
    if status == 200:
        ok.append(f"health OK: {health}")
    else:
        errors.append(f"health FAILED: {status} {health}")

    tokens: dict[str, str] = {}
    for email, password, role in USERS:
        status, data = req("POST", "auth/login", body={"email": email, "password": password})
        if status == 200 and data and data.get("access_token"):
            tokens[role] = data["access_token"]
            ok.append(f"login {role} OK")
        else:
            errors.append(f"login {role} FAILED: {status} {data}")

    if "operator" in tokens:
        status, _ = req("GET", "core/waste-types?page=1&page_size=10", tokens["operator"])
        if status == 200:
            ok.append("operator can read waste-types")
        else:
            errors.append(f"operator waste-types: HTTP {status}")

        status, _ = req("GET", "core/organizations", tokens["operator"])
        if status == 200:
            ok.append("operator can read organizations")
        else:
            errors.append(f"operator organizations: HTTP {status}")

    if "chief" in tokens:
        try:
            n = count_waste_types(tokens["chief"])
            if n >= 9000:
                ok.append(f"FKKO count OK: {n}")
            elif n >= 500:
                errors.append(f"FKKO only {n} — import_fkko not run?")
            else:
                errors.append(f"FKKO too few: {n}")
        except Exception as e:
            errors.append(f"FKKO count error: {e}")

        status, batches = req("GET", "accounting/batches", tokens["chief"])
        if status == 200 and isinstance(batches, list):
            ok.append(f"batches OK: {len(batches)}")
            if batches:
                bid = batches[0]["id"]
                status2, hist = req(
                    "GET",
                    f"accounting/batches/{bid}/classification-history",
                    tokens["chief"],
                )
                if status2 == 200 and isinstance(hist, list):
                    ok.append("classification-history OK")
                else:
                    errors.append(f"classification-history: {status2} {hist}")
        else:
            errors.append(f"batches FAILED: {status}")

        status, dash = req("GET", "reporting/dashboard", tokens["chief"])
        if status == 200 and isinstance(dash, dict):
            pending = dash.get("pending_classification_count")
            overdue = dash.get("overdue_storage_count")
            ok.append(f"dashboard OK (pending={pending}, overdue={overdue})")
        else:
            errors.append(f"dashboard FAILED: {status}")

        status, reports = req("GET", "reporting/reports", tokens["chief"])
        if status == 200:
            count = len(reports) if isinstance(reports, list) else len((reports or {}).get("items", []))
            ok.append(f"stored reports endpoint OK: {count}")
        else:
            errors.append(f"reporting/reports FAILED: {status} {reports}")

    print("=== EcoDesk API verification ===")
    for line in ok:
        print(f"[OK] {line}")
    for line in errors:
        print(f"[FAIL] {line}")
    print(f"\nResult: {len(ok)} passed, {len(errors)} failed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
