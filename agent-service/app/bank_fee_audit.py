from __future__ import annotations

import json
import os
import re
from collections import defaultdict
from decimal import Decimal, InvalidOperation
from typing import Any

PERSIAN_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")

ALIASES = {
    "bank_id": ["bank_transaction_id", "banktransactionid", "شناسه بانکی", "شناسه تراکنش بانکی", "شناسه ردیف بانکی", "شماره پیگیری بانکی"],
    "matched_id": ["matched_transaction_id", "matchedtransactionid", "شناسه تراکنش", "شناسه تراکنش تطبیق", "شناسه سند"],
    "amount": ["amount", "مبلغ", "مبلغ تراکنش", "مبلغ واریز/برداشت"],
    "description": ["description", "شرح", "شرح تراکنش", "بابت"],
    "status": ["status", "وضعیت", "وضعیت تطبیق", "reconciliation_status"],
    "date": ["date", "تاریخ", "تاریخ تراکنش"],
    "fee": ["fee", "کارمزد", "مبلغ کارمزد"],
}

def norm(value: Any) -> str:
    s = str(value or "").translate(PERSIAN_DIGITS).strip().lower()
    s = s.replace("ي", "ی").replace("ك", "ک")
    return re.sub(r"[\u200c\s_\-]+", "", s)

def find_col(headers: list[str], key: str) -> int | None:
    normalized = [norm(x) for x in headers]
    for alias in ALIASES[key]:
        target = norm(alias)
        if target in normalized:
            return normalized.index(target)
    return None

def amount_value(value: Any) -> Decimal | None:
    raw = str(value or "").translate(PERSIAN_DIGITS).replace(",", "").replace("٬", "").replace("٫", ".").strip()
    raw = re.sub(r"[^0-9.\-]", "", raw)
    if not raw:
        return None
    try:
        return Decimal(raw)
    except InvalidOperation:
        return None

def rows_from_values(values: list[list[Any]]) -> tuple[list[dict[str, Any]], dict[str, int | None]]:
    if not values:
        return [], {k: None for k in ALIASES}
    headers = [str(x) for x in values[0]]
    cols = {key: find_col(headers, key) for key in ALIASES}
    rows = []
    for row_number, raw in enumerate(values[1:], start=2):
        def get(key: str):
            idx = cols[key]
            return raw[idx] if idx is not None and idx < len(raw) else ""
        rows.append({
            "row": row_number,
            "bank_id": str(get("bank_id")).strip(),
            "matched_id": str(get("matched_id")).strip(),
            "amount": amount_value(get("amount")),
            "description": str(get("description")).strip(),
            "status": norm(get("status")),
            "date": str(get("date")).strip(),
            "fee": str(get("fee")).strip(),
        })
    return rows, cols

def audit_rows(bank_values: list[list[Any]], transaction_values: list[list[Any]]) -> dict[str, Any]:
    bank, bank_cols = rows_from_values(bank_values)
    tx, tx_cols = rows_from_values(transaction_values)
    findings: list[dict[str, Any]] = []

    missing_bank_id = sum(not r["bank_id"] for r in bank)
    id_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in bank:
        if row["bank_id"]:
            id_groups[norm(row["bank_id"])].append(row)

    duplicate_groups = [g for g in id_groups.values() if len(g) > 1]
    duplicate_rows = sum(len(g) - 1 for g in duplicate_groups)
    for group in duplicate_groups:
        findings.append({
            "type": "duplicate_bank_id", "severity": "warning",
            "bank_rows": [r["row"] for r in group],
            "bank_id": group[0]["bank_id"],
            "message": "شناسه بانکی در چند ردیف تکرار شده؛ تکراری بودن واقعی باید با تاریخ، مبلغ و شرح بررسی شود."
        })

    tx_ids = {norm(r["matched_id"]) for r in tx if r["matched_id"]}
    contradictory = []
    waiting_words = ("انتظارتطبیق", "درانتظار", "pending", "unmatched")
    matched_words = ("تطبیقشد", "تطبیقشده", "matched", "reconciled")
    for row in bank:
        if row["matched_id"] and any(w in row["status"] for w in waiting_words):
            contradictory.append(row)
        if row["matched_id"] and any(w in row["status"] for w in matched_words) and norm(row["matched_id"]) not in tx_ids:
            findings.append({
                "type": "orphan_matched_id", "severity": "high", "bank_rows": [row["row"]],
                "bank_id": row["bank_id"], "message": "شناسه تراکنش متصل در فهرست تراکنش‌ها پیدا نشد."
            })
    for row in contradictory:
        findings.append({
            "type": "status_conflict", "severity": "high", "bank_rows": [row["row"]],
            "bank_id": row["bank_id"], "message": "ردیف دارای شناسه تراکنش است اما متن وضعیت آن در انتظار تطبیق به نظر می‌رسد."
        })

    fee_candidates = [r for r in bank if "کارمزد" in r["description"] or r["fee"]]
    fee_id_groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in fee_candidates:
        if row["bank_id"]:
            fee_id_groups[norm(row["bank_id"])].append(row)
    duplicate_fee_groups = [g for g in fee_id_groups.values() if len(g) > 1]

    unmatched_fee = [r for r in fee_candidates if not r["matched_id"]]
    matched_fee = [r for r in fee_candidates if r["matched_id"]]
    missing_columns = [key for key, idx in bank_cols.items() if idx is None and key in ("bank_id", "matched_id", "amount", "description", "status")]
    tx_missing_columns = [key for key, idx in tx_cols.items() if idx is None and key in ("matched_id",)]

    return {
        "read_only": True,
        "summary": {
            "bank_rows": len(bank), "transaction_rows": len(tx),
            "fee_candidates": len(fee_candidates),
            "fee_matched": len(matched_fee), "fee_waiting": len(unmatched_fee),
            "duplicate_bank_id_groups": len(duplicate_groups),
            "duplicate_bank_id_extra_rows": duplicate_rows,
            "duplicate_fee_id_groups": len(duplicate_fee_groups),
            "status_conflicts": len(contradictory),
            "missing_bank_ids": missing_bank_id,
            "findings": len(findings),
        },
        "missing_columns": {"bank_sheet": missing_columns, "transactions_sheet": tx_missing_columns},
        "findings": findings[:500],
        "notes": [
            "این گزارش فقط از روی مقادیر خوانده‌شده ساخته شده و هیچ سلولی را تغییر نمی‌دهد.",
            "تکرار شناسه به‌تنهایی اثبات تکراری بودن تراکنش نیست؛ مبلغ، تاریخ و شرح نیز باید مقایسه شوند.",
            "نام ستون‌های ناشناخته در گزارش آمده است؛ تا زمان تطبیق ستون‌ها، شمارش‌ها ممکن است ناقص باشند."
        ],
    }

def fetch_sheet_values() -> tuple[list[list[Any]], list[list[Any]]]:
    raw = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON", "").strip()
    spreadsheet_id = os.getenv("GOOGLE_SHEETS_SPREADSHEET_ID", "").strip()
    bank_range = os.getenv("BANK_RECONCILIATION_RANGE", "").strip()
    tx_range = os.getenv("TRANSACTIONS_RANGE", "").strip()
    if not all((raw, spreadsheet_id, bank_range, tx_range)):
        raise RuntimeError("Google Sheets read-only settings are incomplete")
    from google.oauth2.service_account import Credentials
    from googleapiclient.discovery import build
    info = json.loads(raw)
    credentials = Credentials.from_service_account_info(
        info, scopes=["https://www.googleapis.com/auth/spreadsheets.readonly"]
    )
    service = build("sheets", "v4", credentials=credentials, cache_discovery=False)
    api = service.spreadsheets().values()
    bank = api.get(spreadsheetId=spreadsheet_id, range=bank_range).execute().get("values", [])
    tx = api.get(spreadsheetId=spreadsheet_id, range=tx_range).execute().get("values", [])
    return bank, tx
