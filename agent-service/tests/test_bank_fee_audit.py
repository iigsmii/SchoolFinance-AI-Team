import unittest

from app.bank_fee_audit import audit_rows, amount_value, norm


class BankFeeAuditTests(unittest.TestCase):
    def test_persian_digit_amount_and_normalization(self):
        self.assertEqual(amount_value("۱٬۲۵۰٬۰۰۰ ریال"), 1250000)
        self.assertEqual(norm("در انتظار تطبیق"), "درانتظارتطبیق")

    def test_duplicate_ids_and_waiting_fee_counts(self):
        bank = [
            ["شناسه بانکی", "شناسه تراکنش", "مبلغ", "شرح", "وضعیت"],
            ["B-1", "", "5000", "کارمزد پیامک", "در انتظار تطبیق"],
            ["B-1", "", "5000", "کارمزد پیامک", "در انتظار تطبیق"],
            ["B-2", "T-2", "9000", "کارمزد انتقال", "در انتظار تطبیق"],
        ]
        transactions = [["شناسه تراکنش"], ["T-2"]]
        result = audit_rows(bank, transactions)
        summary = result["summary"]
        self.assertEqual(summary["fee_candidates"], 3)
        self.assertEqual(summary["fee_waiting"], 2)
        self.assertEqual(summary["fee_matched"], 1)
        self.assertEqual(summary["duplicate_bank_id_groups"], 1)
        self.assertEqual(summary["status_conflicts"], 1)

    def test_missing_headers_are_reported(self):
        result = audit_rows([["شرح"], ["کارمزد"]], [["عنوان"], ["هزینه"]])
        self.assertIn("bank_id", result["missing_columns"]["bank_sheet"])
        self.assertIn("matched_id", result["missing_columns"]["transactions_sheet"])


if __name__ == "__main__":
    unittest.main()
