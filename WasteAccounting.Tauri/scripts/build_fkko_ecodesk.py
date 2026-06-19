#!/usr/bin/env python3
"""Сборка расширенного справочника ФККО для EcoDesk (~9100 записей)."""

from __future__ import annotations

import gzip
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CSHARP_DATA = ROOT.parent / "WasteAccountingClient.CSharp" / "data" / "fkko_full.json"
OUT_DIR = ROOT / "src-tauri" / "resources"
PUBLIC_DIR = ROOT / "public"

DOCUMENT = "Приказ Росприроднадзора от 22.05.2017 № 242 (ред. от 20.12.2024)"

AGGREGATE = {
    "00": "Не требует определения",
    "10": "Жидкое",
    "20": "Твердое",
    "21": "Кусковая форма",
    "22": "Стружка",
    "23": "Волокно",
    "29": "Прочие формы твердых веществ",
    "30": "Дисперсные системы",
    "31": "Жидкое в жидком",
    "32": "Твердое в жидком",
    "33": "Твердое в газе",
    "39": "Прочие дисперсные системы",
    "40": "Твердые сыпучие материалы",
    "41": "Порошок",
    "42": "Пыль",
    "43": "Опилки",
    "49": "Прочие сыпучие материалы",
    "50": "Изделия из твердых материалов",
    "51": "Изделие из одного материала",
    "52": "Изделия из нескольких материалов",
    "53": "Изделия, содержащие жидкость",
    "54": "Изделия, содержащие газ",
    "60": "Изделия из волокон",
    "61": "Изделие из одного волокна",
    "62": "Изделия из нескольких волокон",
    "70": "Смеси твердых материалов и изделий",
    "71": "Смесь твердых материалов",
    "72": "Смесь твердых материалов и изделий",
}

BLOCK_PRODUCTION = {
    "1": "Сельское, лесное хозяйство, рыбоводство",
    "2": "Добыча полезных ископаемых",
    "3": "Обрабатывающие производства",
    "4": "Обеспечение электроэнергией, газом, паром",
    "5": "Водоснабжение, водоотведение, обращение с отходами",
    "6": "Строительство",
    "7": "Транспортировка и хранение",
    "8": "Деятельность гостиниц и общепита",
    "9": "Прочие виды деятельности",
}


def digits(code: str) -> str:
    return re.sub(r"\s+", "", code or "")


def aggregate_state(fkko_code: str) -> str:
    d = digits(fkko_code)
    if len(d) < 10:
        return "—"
    key = d[8:10]
    return AGGREGATE.get(key, f"Код {key}")


def production_from_code(fkko_code: str) -> str:
    d = digits(fkko_code)
    if not d:
        return "—"
    return BLOCK_PRODUCTION.get(d[0], "—")


def process_from_name(name: str) -> str:
    lower = (name or "").lower()
    rules = [
        ("отбраков", "Отбраковка"),
        ("предпосев", "Предпосевная подготовка семян"),
        ("уборк", "Уборка урожая"),
        ("очистк", "Механическая очистка и сортировка"),
        ("переработ", "Переработка сырья"),
        ("ремонт", "Ремонт и техническое обслуживание"),
        ("демонтаж", "Демонтаж и ликвидация"),
    ]
    for needle, label in rules:
        if needle in lower:
            return label
    return "Образование отходов в процессе хозяйственной деятельности"


def criterion(hazard: int) -> str:
    if hazard == 5:
        return "ф"
    if hazard == 4:
        return "р, э"
    if hazard in (2, 3):
        return "э"
    if hazard == 1:
        return "р, э"
    return "—"


def recycling_technology(name: str, hazard: int, aggregate: str) -> str:
    lower = (name or "").lower()
    if hazard == 5:
        if any(w in lower for w in ("солом", "мякин", "ботв", "опил", "грунт")):
            return (
                "Комpostирование или использование в качестве вторичного сырья "
                "(мульчирование, обогащение почвы). Для неорганических V класса — "
                "размещение на объектах, не требующих специальных мер."
            )
        return (
            "Размещение на полигоне V класса либо утилизация при наличии "
            "технологической возможности переработки без обезвреживания."
        )
    if hazard == 4:
        return (
            "Сортировка, измельчение, переработка с получением вторичного сырья "
            "(металл — на металлолом, пластмассы — грануляция, строительные — дробление)."
        )
    if hazard == 3:
        return (
            "Обезвреживание и утилизация на лицензированном объекте: "
            "термическая обработка, нейтрализация, регенерация в зависимости от состава."
        )
    if hazard == 2:
        return (
            "Обезвреживание на специализированном предприятии: "
            "термическое уничтожение, химическое обезвреживание, стабилизация/с solidification."
        )
    if hazard == 1:
        return (
            "Изоляция, транспортировка и обезвреживание на объекте с лицензией "
            "на I–II класс: термическое уничтожение, захоронение в спецполигон."
        )
    if "жидк" in aggregate.lower():
        return "Сбор, отстой, локальные очистные сооружения или передача на обезвреживание."
    return "Индивидуальный подбор технологии по паспорту отхода и результатам лаборатории."


def economic_note(hazard: int, name: str) -> str:
    lower = (name or "").lower()
    if hazard >= 4:
        if any(w in lower for w in ("металл", "макулат", "пласт", "древес", "стекл")):
            return (
                "Экономически целесообразна переработка: есть рынок вторичного сырья, "
                "доход от реализации может покрыть логистику."
            )
        return (
            "Целесообразно снижать затраты за счёт сортировки на месте образования; "
            "переработка возможна при достаточных объёмах партии."
        )
    if hazard == 3:
        return (
            "Переработка оправдана при крупных регулярных объёмах; иначе "
            "прямое обезвреживание может быть дешевле с учётом логистики."
        )
    return (
        "Приоритет — безопасное обезвреживание; экономика вторична к требованиям "
        "природоохранного законодательства."
    )


def enrich(row: dict) -> dict:
    fkko = row.get("fkko_code") or ""
    hazard = int(row.get("hazard_class") or 0)
    name = row.get("name") or ""
    agg = aggregate_state(fkko)
    return {
        "code": row.get("code"),
        "name": name,
        "fkko_code": fkko,
        "hazard_class": hazard if hazard in range(1, 6) else None,
        "production": production_from_code(fkko),
        "process": process_from_name(name),
        "aggregate_state": agg,
        "criterion": criterion(hazard) if hazard else "—",
        "document_basis": DOCUMENT,
        "recycling_technology": recycling_technology(name, hazard, agg),
        "economic_note": economic_note(hazard, name),
    }


def main() -> None:
    source = CSHARP_DATA
    if not source.exists():
        raise SystemExit(f"Не найден {source}. Сначала выполните scrape_fkko.py в C# проекте.")

    rows = json.loads(source.read_text(encoding="utf-8"))
    enriched = [enrich(r) for r in rows if r.get("fkko_code")]
    # Только позиции с классом I–V для регистрации; остальные — для справочника
    registrable = sum(1 for r in enriched if r.get("hazard_class"))

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    PUBLIC_DIR.mkdir(parents=True, exist_ok=True)

    for out in (OUT_DIR / "fkko_ecodesk.json.gz", PUBLIC_DIR / "fkko_ecodesk.json.gz"):
        with gzip.open(out, "wt", encoding="utf-8") as f:
            json.dump(enriched, f, ensure_ascii=False, separators=(",", ":"))
        print(f"Записано {len(enriched)} ({registrable} с классом I–V): {out} ({out.stat().st_size // 1024} KB)")

    # Совместимость со старым именем
    for out in (OUT_DIR / "fkko_operator.json.gz", PUBLIC_DIR / "fkko_operator.json.gz"):
        slim = [
            {
                "code": r["code"],
                "name": r["name"],
                "fkko_code": r["fkko_code"],
                "hazard_class": r["hazard_class"],
            }
            for r in enriched
            if r.get("hazard_class")
        ]
        with gzip.open(out, "wt", encoding="utf-8") as f:
            json.dump(slim, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    main()
