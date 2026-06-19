#!/usr/bin/env python3
"""Проверка логики клиента без GUI (парсинг, типы ответов API)."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_fkko_bundle():
    import gzip
    paths = [
        ROOT / "src-tauri" / "resources" / "fkko_ecodesk.json.gz",
        ROOT / "public" / "fkko_ecodesk.json.gz",
    ]
    for p in paths:
        if not p.exists():
            continue
        with gzip.open(p, "rt", encoding="utf-8") as f:
            data = json.load(f)
        assert isinstance(data, list), "FKKO must be array"
        assert len(data) >= 9000, f"FKKO too small in {p}: {len(data)}"
        sample = data[0]
        assert "fkko_code" in sample and "name" in sample
        registrable = sum(1 for x in data if 1 <= (x.get("hazard_class") or 0) <= 5)
        print(f"[OK] FKKO bundle {p.name}: {len(data)} rows, {registrable} registrable")
        return
    raise FileNotFoundError("fkko_ecodesk.json.gz not found")


def test_api_ts_exports():
    api = (ROOT / "src" / "lib" / "api.ts").read_text(encoding="utf-8")
    required_api = [
        "getAllWasteTypes",
        "uploadStoredReport",
        "downloadStoredReport",
        "getStoredReports",
        "createBatch",
    ]
    for name in required_api:
        assert f"export async function {name}" in api or f"export function {name}" in api, f"missing {name}"
    print("[OK] api.ts exports present")


def test_reports_page():
    text = (ROOT / "src" / "pages" / "ReportsPage.tsx").read_text(encoding="utf-8")
    assert "getStoredReports" in text
    assert "downloadStoredReport" in text
    assert "uploadToServer" in text or "exportTable" in text
    print("[OK] ReportsPage wired to server reports")


def main():
    errors = []
    tests = [test_fkko_bundle, test_api_ts_exports, test_reports_page]
    for t in tests:
        try:
            t()
        except Exception as e:
            errors.append(f"{t.__name__}: {e}")
            print(f"[FAIL] {t.__name__}: {e}")
    print(f"\nClient checks: {len(tests) - len(errors)}/{len(tests)} passed")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
