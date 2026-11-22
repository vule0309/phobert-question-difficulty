"""Mô-đun tiền xử lý văn bản tiếng Việt cho PhoBERT (FR-05, NFR-05).

QUAN TRỌNG (Tính nhất quán NFR-05):
Quy trình chuẩn hóa `normalize_text` và tách từ `segment_vietnamese` được giữ
nhất quán tuyệt đối với notebook huấn luyện `train_difficulty_predictor_phobert_1.ipynb`:
  1. Chuẩn hóa Unicode về dạng dựng sẵn (NFC).
  2. Xóa tiền tố đánh số câu hỏi đầu dòng ("Câu 1:", "Cau 12.", "Question 3)").
  3. Gom gọn khoảng trắng thừa.
  4. Tách từ ghép tiếng Việt bằng PyVi (`ViTokenizer.tokenize`).
"""

import re
import unicodedata

try:
    from pyvi import ViTokenizer

    HAS_PYVI = True
except ImportError:
    ViTokenizer = None
    HAS_PYVI = False

_LEADING_QUESTION_PREFIX = re.compile(
    r"^(?:câu|cau|question)\s*\d+\s*[.:)\-]?\s*",
    flags=re.IGNORECASE,
)


def normalize_text(text: str) -> str:
    """Chuẩn hóa câu hỏi tiếng Việt về Unicode NFC và làm sạch khoảng trắng."""
    if not isinstance(text, str):
        return ""
    cleaned = unicodedata.normalize("NFC", text).strip()
    cleaned = _LEADING_QUESTION_PREFIX.sub("", cleaned)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def segment_vietnamese(normalized_text: str) -> str:
    """Tách từ ghép tiếng Việt bằng PyVi (nối âm tiết bằng '_') cho BPE của PhoBERT."""
    if not normalized_text:
        return ""
    if HAS_PYVI and ViTokenizer is not None:
        return ViTokenizer.tokenize(normalized_text)
    return normalized_text


def preprocess_for_phobert(raw_text: str) -> tuple[str, str]:
    """Trả về cặp (văn bản đã chuẩn hóa, văn bản đã tách từ cho PhoBERT)."""
    normalized = normalize_text(raw_text)
    segmented = segment_vietnamese(normalized)
    return normalized, segmented
