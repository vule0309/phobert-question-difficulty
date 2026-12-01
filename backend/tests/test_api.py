"""Bộ kiểm thử tích hợp Backend (Giai đoạn 7 — Kiểm thử FR-04..FR-09 & BR-01..BR-12).

Chạy bằng unittest (không cần cài thêm thư viện):
    python -m unittest discover -s tests -v
Hoặc bằng pytest:
    pytest -v
"""

import asyncio
import tempfile
import unittest
from io import BytesIO
from unittest.mock import patch
from pathlib import Path
from uuid import uuid4

import httpx
from fastapi.testclient import TestClient
from openpyxl import Workbook, load_workbook

from app.core.config import Settings
from app.core.exceptions import DatabaseUnavailableError
from app.core.security import AuthenticatedUser
from app.inference.phobert_service import PredictionResult
from app.main import create_app
from app.modules.evaluations.labels import DifficultyLabel
from app.modules.evaluations.repository import EvaluationRepository


class TestEvaluationAPI(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp_dir = tempfile.TemporaryDirectory()
        db_file = Path(self._tmp_dir.name) / "test_evaluations.db"
        self.settings = Settings(
            auth_mode="local",
            db_mode="local",
            local_sqlite_path=str(db_file),
            model_dir=str(Path(self._tmp_dir.name) / "missing_model"),
            max_token_length=256,
            max_char_length=1000,
        )
        self.app = create_app(self.settings)
        self.client_ctx = TestClient(self.app)
        with patch("app.main.PhoBERTClassifierService", autospec=True) as classifier_class:
            classifier = classifier_class.return_value
            classifier.is_loaded = True
            classifier.model_mode = "phobert"
            classifier.model_name = "test-model"
            classifier.device = "cpu"
            classifier.max_length = self.settings.max_token_length
            classifier.predict.return_value = PredictionResult(
                normalized_text="",
                segmented_text="",
                predicted_label=DifficultyLabel.EASY,
                confidence=0.8,
                probabilities={
                    DifficultyLabel.EASY.value: 0.8,
                    DifficultyLabel.MEDIUM.value: 0.1,
                    DifficultyLabel.HARD.value: 0.1,
                },
            )
            self.client = self.client_ctx.__enter__()

        self.user_a_id = uuid4()
        self.user_b_id = uuid4()
        self.headers_a = {"Authorization": f"Bearer local:{self.user_a_id}:sv_a@vku.udn.vn"}
        self.headers_b = {"Authorization": f"Bearer local:{self.user_b_id}:sv_b@vku.udn.vn"}

    def tearDown(self) -> None:
        self.client_ctx.__exit__(None, None, None)
        try:
            self._tmp_dir.cleanup()
        except OSError:
            pass

    def test_health_endpoint(self) -> None:
        resp = self.client.get("/api/v1/health")
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertEqual(body["status"], "healthy")
        self.assertTrue(body["phobert_loaded"])
        self.assertEqual(body["model_mode"], "phobert")

    def test_unavailable_model_returns_503_without_saving_history(self) -> None:
        with TestClient(create_app(self.settings)) as client:
            health = client.get("/api/v1/health")
            self.assertFalse(health.json()["phobert_loaded"])
            self.assertEqual(health.json()["model_mode"], "unavailable")
            response = client.post(
                "/api/v1/evaluations",
                json={"question_text": "Triết học là gì?"},
                headers=self.headers_a,
            )
            self.assertEqual(response.status_code, 503)
            history = client.get("/api/v1/evaluations", headers=self.headers_a)
            self.assertEqual(history.json()["items"], [])

    def test_br01_br02_reject_unauthenticated_requests(self) -> None:
        post_resp = self.client.post("/api/v1/evaluations", json={"question_text": "Triết học là gì?"})
        self.assertEqual(post_resp.status_code, 401)
        self.assertEqual(post_resp.json()["error_code"], "UNAUTHORIZED")

        get_resp = self.client.get("/api/v1/evaluations")
        self.assertEqual(get_resp.status_code, 401)

    def test_br03_reject_empty_or_whitespace_question(self) -> None:
        resp = self.client.post("/api/v1/evaluations", json={"question_text": "     "}, headers=self.headers_a)
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["error_code"], "INVALID_QUESTION")

    def test_batch_csv_exports_ordered_rows_without_saving_history(self) -> None:
        question = "=1+1"
        long_question = "a" * (self.settings.max_char_length + 1)
        content = f'cau_hoi,ghi_chu\r\n"{question}",x\r\n,y\r\n{long_question},z\r\n'
        files = {"file": ("questions.csv", content.encode("utf-8-sig"), "text/csv")}
        response = self.client.post("/api/v1/evaluations/batch", files=files, headers=self.headers_a)

        self.assertEqual(response.status_code, 200)
        self.assertIn("ket-qua-danh-gia.xlsx", response.headers["content-disposition"])
        sheet = load_workbook(BytesIO(response.content)).active
        self.assertEqual(tuple(cell.value for cell in sheet[1]), (
            "cau_hoi", "du_doan_do_kho", "diem_softmax", "loi",
        ))
        self.assertEqual(tuple(cell.value for cell in sheet[2]), (question, "easy", 0.8, None))
        self.assertEqual(sheet["A2"].data_type, "s")
        self.assertIsNone(sheet["B3"].value)
        self.assertIn("không được để trống", sheet["D3"].value)
        self.assertEqual(sheet["A4"].value, long_question)
        self.assertIn("vượt quá giới hạn", sheet["D4"].value)
        history = self.client.get("/api/v1/evaluations", headers=self.headers_a)
        self.assertEqual(history.json()["items"], [])

    def test_batch_xlsx_reads_first_sheet_and_locates_question_column(self) -> None:
        workbook = Workbook()
        workbook.active.append(["id", "cau_hoi"])
        workbook.active.append([1, "Triết học là gì?"])
        workbook.create_sheet("Ignored").append(["ignored"])
        output = BytesIO()
        workbook.save(output)
        response = self.client.post(
            "/api/v1/evaluations/batch",
            files={"file": ("questions.xlsx", output.getvalue())},
            headers=self.headers_a,
        )
        self.assertEqual(response.status_code, 200)
        sheet = load_workbook(BytesIO(response.content)).active
        self.assertEqual(sheet.max_row, 2)
        self.assertEqual(sheet["A2"].value, "Triết học là gì?")

    def test_batch_validates_authentication_and_file(self) -> None:
        files = {"file": ("questions.csv", b"wrong_header\r\nquestion")}
        path = "/api/v1/evaluations/batch"
        self.assertEqual(self.client.post(path, files=files).status_code, 401)

        for filename, content, status, code in (
            ("questions.csv", b"wrong_header\r\nquestion", 400, "INVALID_BATCH_HEADER"),
            ("questions.xlsx", b"bad workbook", 400, "INVALID_BATCH_FILE"),
            ("questions.txt", b"cau_hoi\nquestion", 400, "INVALID_BATCH_FORMAT"),
            ("questions.csv", b"cau_hoi\n" + b"question\n" * 101, 400, "BATCH_ROW_LIMIT"),
            ("questions.csv", b"x" * (2 * 1024 * 1024 + 1), 413, "BATCH_FILE_TOO_LARGE"),
        ):
            with self.subTest(code=code):
                response = self.client.post(
                    path, files={"file": (filename, content)}, headers=self.headers_a,
                )
                self.assertEqual(response.status_code, status)
                self.assertEqual(response.json()["error_code"], code)

    def test_br05_reject_overlong_question(self) -> None:
        long_text = "triết học " * 300
        resp = self.client.post("/api/v1/evaluations", json={"question_text": long_text}, headers=self.headers_a)
        self.assertEqual(resp.status_code, 400)
        self.assertEqual(resp.json()["error_code"], "QUESTION_TOO_LONG")

    def test_br09_reject_extra_user_id_field_in_body(self) -> None:
        resp = self.client.post(
            "/api/v1/evaluations",
            json={"question_text": "Triết học là gì?", "user_id": str(self.user_b_id)},
            headers=self.headers_a,
        )
        self.assertEqual(resp.status_code, 422)
        self.assertEqual(resp.json()["error_code"], "VALIDATION_ERROR")

    def test_fr04_to_fr09_evaluate_and_isolate_history_per_user(self) -> None:
        q1 = "Phân tích mối quan hệ biện chứng giữa vật chất và ý thức theo chủ nghĩa duy vật biện chứng."
        resp = self.client.post("/api/v1/evaluations", json={"question_text": q1}, headers=self.headers_a)
        self.assertEqual(resp.status_code, 200)
        data = resp.json()
        self.assertIn(data["predicted_label"], ("Dễ", "Trung bình", "Khó"))
        self.assertGreaterEqual(data["confidence"], 0.0)
        self.assertLessEqual(data["confidence"], 1.0)
        self.assertTrue(data["history_saved"])
        self.assertIsNotNone(data["id"])

        # User A thấy đúng bản ghi của mình
        hist_a = self.client.get("/api/v1/evaluations", headers=self.headers_a)
        self.assertEqual(hist_a.status_code, 200)
        self.assertEqual(len(hist_a.json()["items"]), 1)
        self.assertEqual(hist_a.json()["items"][0]["question_text"], q1)

        # User B KHÔNG thấy lịch sử của User A (BR-08, NFR-02)
        hist_b = self.client.get("/api/v1/evaluations", headers=self.headers_b)
        self.assertEqual(hist_b.status_code, 200)
        self.assertEqual(len(hist_b.json()["items"]), 0)

    def test_delete_history_is_scoped_to_owner(self) -> None:
        path = "/api/v1/evaluations"

        def create_record(question, headers):
            response = self.client.post(path, json={"question_text": question}, headers=headers)
            self.assertEqual(response.status_code, 200)
            return response.json()["id"]

        def history_ids(headers):
            response = self.client.get(path, headers=headers)
            self.assertEqual(response.status_code, 200)
            return [item["id"] for item in response.json()["items"]]

        first_id = create_record("Triết học là gì?", self.headers_a)
        second_id = create_record("Ý thức là gì?", self.headers_a)
        other_id = create_record("Vật chất là gì?", self.headers_b)

        self.assertEqual(self.client.delete(path).status_code, 401)
        self.assertEqual(self.client.delete(f"{path}/{first_id}").status_code, 401)
        self.assertEqual(self.client.delete(f"{path}/invalid", headers=self.headers_a).status_code, 422)
        self.assertEqual(self.client.delete(f"{path}/{other_id}", headers=self.headers_a).status_code, 204)
        self.assertEqual(history_ids(self.headers_b), [other_id])

        for _ in range(2):
            response = self.client.delete(f"{path}/{first_id}", headers=self.headers_a)
            self.assertEqual(response.status_code, 204)
            self.assertEqual(response.content, b"")
            self.assertEqual(history_ids(self.headers_a), [second_id])

        for _ in range(2):
            response = self.client.delete(path, headers=self.headers_a)
            self.assertEqual(response.status_code, 204)
            self.assertEqual(history_ids(self.headers_a), [])
            self.assertEqual(history_ids(self.headers_b), [other_id])

    def test_supabase_history_delete_uses_user_filter_and_jwt(self) -> None:
        settings = self.settings.model_copy(update={
            "db_mode": "supabase",
            "supabase_url": "https://example.test",
            "supabase_anon_key": "test-key",
        })
        user = AuthenticatedUser(self.user_a_id, "a@example.test", "test-user-token")
        repository = EvaluationRepository(settings)
        evaluation_id = uuid4()
        requests = []

        def handle_request(request):
            requests.append(request)
            return httpx.Response(204)

        async def delete_records():
            await repository.delete_by_user(user, evaluation_id)
            await repository.delete_by_user(user)

        async_client = httpx.AsyncClient
        transport = httpx.MockTransport(handle_request)
        with patch("app.modules.evaluations.repository.httpx.AsyncClient", side_effect=lambda **kwargs: (
            async_client(transport=transport, **kwargs)
        )):
            asyncio.run(delete_records())

        owner_filter = {"user_id": f"eq.{user.user_id}"}
        self.assertEqual([dict(request.url.params) for request in requests], [
            {**owner_filter, "id": f"eq.{evaluation_id}"},
            owner_filter,
        ])
        for request in requests:
            self.assertEqual(request.method, "DELETE")
            self.assertEqual(request.url.path, "/rest/v1/evaluations")
            self.assertEqual(request.headers["Authorization"], "Bearer test-user-token")

    def test_br12_returns_result_with_history_saved_false_on_db_failure(self) -> None:
        async def failing_save(*_args, **_kwargs):
            raise DatabaseUnavailableError("Mô phỏng lỗi kết nối Supabase.")

        self.app.state.repository.save_evaluation = failing_save
        resp = self.client.post(
            "/api/v1/evaluations",
            json={"question_text": "Triết học có chức năng cơ bản nào?"},
            headers=self.headers_a,
        )
        self.assertEqual(resp.status_code, 200)
        body = resp.json()
        self.assertFalse(body["history_saved"])
        self.assertIsNone(body["id"])
        self.assertIn(body["predicted_label"], ("Dễ", "Trung bình", "Khó"))


if __name__ == "__main__":
    unittest.main()
