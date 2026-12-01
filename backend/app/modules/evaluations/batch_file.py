"""Đọc danh sách câu hỏi và tạo file Excel kết quả trong bộ nhớ."""

import csv
from collections.abc import Iterable
from io import BytesIO, StringIO
from pathlib import Path
from xml.etree.ElementTree import ParseError
from zipfile import BadZipFile, ZipFile

from defusedxml.common import DefusedXmlException
from openpyxl import Workbook, load_workbook
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE
from openpyxl.utils.exceptions import InvalidFileException

from app.core.exceptions import AppError

MAX_FILE_BYTES = 2 * 1024 * 1024
MAX_ROWS = 100
MAX_XLSX_EXPANDED_BYTES = 16 * 1024 * 1024
XLSX_MEDIA_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


def _read_rows(rows: Iterable[list | tuple]) -> list[str]:
    rows = iter(rows)
    header = next(rows, ())
    columns = [index for index, name in enumerate(header) if name == "cau_hoi"]
    if len(columns) != 1:
        message = (
            "File thiếu cột cau_hoi. Hãy sửa tên cột rồi tải lại."
            if not columns
            else "File có nhiều cột cau_hoi. Hãy giữ lại một cột rồi tải lại."
        )
        raise AppError(400, "INVALID_BATCH_HEADER", message)

    column = columns[0]
    questions = []
    for row in rows:
        if len(questions) >= MAX_ROWS:
            raise AppError(400, "BATCH_ROW_LIMIT", f"File chỉ được chứa tối đa {MAX_ROWS} dòng câu hỏi.")
        value = row[column] if column < len(row) else None
        question = "" if value is None else str(value)
        if ILLEGAL_CHARACTERS_RE.search(question) or "\ufffe" in question or "\uffff" in question:
            raise AppError(400, "INVALID_BATCH_FILE", "File có ký tự không hợp lệ. Hãy kiểm tra nội dung rồi tải lại.")
        questions.append(question)

    if not questions:
        raise AppError(400, "EMPTY_BATCH_FILE", "File chưa có dòng câu hỏi nào.")
    return questions


def _read_xlsx(content: bytes) -> list[str]:
    with ZipFile(BytesIO(content)) as archive:
        if sum(entry.file_size for entry in archive.infolist()) > MAX_XLSX_EXPANDED_BYTES:
            raise AppError(413, "BATCH_FILE_TOO_LARGE", "File Excel quá lớn sau khi giải nén.")

    workbook = load_workbook(BytesIO(content), read_only=True, data_only=True, keep_links=False)
    try:
        if not workbook.worksheets:
            raise AppError(400, "EMPTY_BATCH_FILE", "File Excel chưa có trang tính chứa câu hỏi.")
        sheet = workbook.worksheets[0]
        sheet.reset_dimensions()
        return _read_rows(sheet.iter_rows(values_only=True))
    finally:
        workbook.close()


def read_questions(filename: str, content: bytes) -> list[str]:
    if len(content) > MAX_FILE_BYTES:
        raise AppError(413, "BATCH_FILE_TOO_LARGE", "Dung lượng file tối đa là 2 MB.")

    extension = Path(filename).suffix.lower()
    try:
        if extension == ".csv":
            return _read_rows(csv.reader(StringIO(content.decode("utf-8-sig"), newline=""), strict=True))
        if extension == ".xlsx":
            return _read_xlsx(content)
    except (
        ValueError, TypeError, KeyError, IndexError, OSError, csv.Error,
        BadZipFile, InvalidFileException, ParseError, DefusedXmlException,
    ) as exc:
        raise AppError(
            400, "INVALID_BATCH_FILE",
            "Không đọc được file. Hãy dùng Excel (.xlsx) hoặc CSV mã hóa UTF-8.",
        ) from exc

    raise AppError(400, "INVALID_BATCH_FORMAT", "Hãy chọn file Excel (.xlsx) hoặc CSV (.csv).")


def write_results(rows: Iterable[tuple[str, str | None, float | None, str | None]]) -> bytes:
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Kết quả"
    sheet.append(("cau_hoi", "du_doan_do_kho", "diem_softmax", "loi"))
    for row_number, (question, label, score, error) in enumerate(rows, start=2):
        sheet.append((question, label, score, error))
        # Nội dung từ file đầu vào phải được ghi dưới dạng văn bản Excel.
        sheet.cell(row_number, 1).data_type = "s"
        sheet.cell(row_number, 3).number_format = "0.0000"

    sheet.freeze_panes = "A2"
    sheet.auto_filter.ref = sheet.dimensions
    for column, width in (("A", 72), ("B", 20), ("C", 18), ("D", 64)):
        sheet.column_dimensions[column].width = width

    output = BytesIO()
    workbook.save(output)
    return output.getvalue()
