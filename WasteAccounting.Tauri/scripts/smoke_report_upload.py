#!/usr/bin/env python3
"""Smoke: upload test report to server (multipart)."""
import json
import sys
import urllib.error
import urllib.request
from email.generator import _make_boundary

BASE = "http://178.57.217.79:8080/api/v1"


def login():
    body = json.dumps({"email": "chief@eco.local", "password": "chief123"}).encode()
    req = urllib.request.Request(
        f"{BASE}/auth/login",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read())["access_token"]


def upload_report(token: str):
    boundary = _make_boundary()
    body = b""
    fields = [
        ("report_type", "batches_excel"),
        ("title", "EcoDesk smoke test"),
    ]
    for name, value in fields:
        body += f"--{boundary}\r\n".encode()
        body += f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode()
        body += f"{value}\r\n".encode()
    file_content = b"PK\x03\x04fake-xlsx-smoke"
    body += f"--{boundary}\r\n".encode()
    body += b'Content-Disposition: form-data; name="file"; filename="smoke-test.xlsx"\r\n'
    body += b"Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n"
    body += file_content + b"\r\n"
    body += f"--{boundary}--\r\n".encode()

    req = urllib.request.Request(
        f"{BASE}/reporting/reports",
        data=body,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.status, json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def main():
    token = login()
    status, data = upload_report(token)
    if status in (200, 201):
        print(f"[OK] report upload HTTP {status}: {data}")
        return 0
    print(f"[FAIL] report upload HTTP {status}: {data}")
    return 1


if __name__ == "__main__":
    sys.exit(main())
