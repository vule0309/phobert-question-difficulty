"""Mô-đun nạp và suy luận mô hình PhoBERT đã fine-tune (FR-06, BR-05, BR-06, BR-11).

Kiến trúc mô hình khớp 100% với notebook `train_difficulty_predictor_phobert_1.ipynb`:
  - PhoBERT encoder (`vinai/phobert-base`) -> `pooler_output` -> `Dropout(0.3)` -> `Linear(hidden_size, 3)`
  - Thư mục checkpoint kỳ vọng tại `MODEL_DIR` (`artifacts/best_model/`):
      ├── model.pt
      ├── model_config.json
      ├── label_map.json
      ├── encoder_config/
      └── tokenizer/
  - Ánh xạ nhãn chuẩn: 0 -> "Dễ", 1 -> "Trung bình", 2 -> "Khó".
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Dict

from app.core.config import Settings
from app.core.exceptions import ModelUnavailableError, QuestionTooLongError
from app.modules.evaluations.labels import DifficultyLabel

from .preprocessing import preprocess_for_phobert

logger = logging.getLogger(__name__)

ID_TO_DISPLAY_LABEL: Dict[int, DifficultyLabel] = {
    0: DifficultyLabel.EASY,
    1: DifficultyLabel.MEDIUM,
    2: DifficultyLabel.HARD,
}

# Ánh xạ ngược trong trường hợp label_map.json lưu nhãn tiếng Anh ("easy"/"medium"/"hard")
RAW_LABEL_TO_DISPLAY: Dict[str, DifficultyLabel] = {
    "easy": DifficultyLabel.EASY,
    "medium": DifficultyLabel.MEDIUM,
    "hard": DifficultyLabel.HARD,
    "dễ": DifficultyLabel.EASY,
    "trung bình": DifficultyLabel.MEDIUM,
    "khó": DifficultyLabel.HARD,
}


@dataclass(frozen=True)
class PredictionResult:
    """Kết quả suy luận thô từ mô-đun AI."""

    normalized_text: str
    segmented_text: str
    predicted_label: DifficultyLabel
    confidence: float
    probabilities: Dict[str, float]


class PhoBERTClassifierService:
    """Quản lý vòng đời Singleton của mô hình PhoBERT và thực hiện suy luận độ khó."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model = None
        self._tokenizer = None
        self._device = "cpu"
        self._max_length: int = settings.max_token_length
        self._label_map: Dict[int, DifficultyLabel] = dict(ID_TO_DISPLAY_LABEL)
        self._loaded: bool = False
        self._model_mode: str = "unloaded"
        self._model_name: str = "vinai/phobert-base"

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    @property
    def model_mode(self) -> str:
        return self._model_mode

    @property
    def model_name(self) -> str:
        return self._model_name

    @property
    def device(self) -> str:
        return self._device

    @property
    def max_length(self) -> int:
        return self._max_length

    def load(self) -> None:
        """Nạp checkpoint PhoBERT một lần duy nhất khi khởi động FastAPI Lifespan."""
        model_dir = self._settings.resolved_model_dir
        self._loaded = False
        self._model_mode = "unavailable"
        try:
            self._load_real_phobert(model_dir)
        except Exception:  # Log the underlying checkpoint or dependency error.
            logger.exception("Không thể nạp bộ mô hình PhoBERT tại %s.", model_dir)
            return

        self._loaded = True
        self._model_mode = "phobert"
        logger.info("Đã nạp mô hình PhoBERT tại %s trên %s.", model_dir, self._device)

    def _load_real_phobert(self, model_dir: Path) -> None:
        """Khởi tạo DifficultyPredictor từ thư mục checkpoint xuất từ notebook Colab."""
        import torch
        import torch.nn as nn
        from transformers import AutoConfig, AutoModel, AutoTokenizer

        class DifficultyPredictor(nn.Module):
            def __init__(self, n_classes: int, dropout: float, encoder_config) -> None:
                super().__init__()
                self.phobert = AutoModel.from_config(encoder_config)
                self.classifier = nn.Sequential(
                    nn.Dropout(dropout),
                    nn.Linear(self.phobert.config.hidden_size, n_classes),
                )

            def forward(self, input_ids, attention_mask):
                outputs = self.phobert(input_ids=input_ids, attention_mask=attention_mask)
                return self.classifier(outputs.pooler_output)

        config_data = json.loads((model_dir / "model_config.json").read_text(encoding="utf-8"))
        raw_labels = json.loads((model_dir / "label_map.json").read_text(encoding="utf-8"))
        self._label_map = {
            int(idx): RAW_LABEL_TO_DISPLAY.get(str(val).strip().lower(), ID_TO_DISPLAY_LABEL[int(idx)])
            for idx, val in raw_labels.items()
        }
        self._max_length = int(config_data.get("max_length", self._settings.max_token_length))

        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self._device = str(device)

        encoder_config = AutoConfig.from_pretrained(model_dir / "encoder_config", local_files_only=True)
        model = DifficultyPredictor(
            n_classes=int(config_data.get("n_classes", 3)),
            dropout=float(config_data.get("dropout", 0.3)),
            encoder_config=encoder_config,
        )
        state_dict = torch.load(model_dir / "model.pt", map_location="cpu", weights_only=True)
        model.load_state_dict(state_dict)
        model.to(device).eval()

        self._model = model
        self._tokenizer = AutoTokenizer.from_pretrained(model_dir / "tokenizer", local_files_only=True)

    def predict(self, raw_question: str) -> PredictionResult:
        """Tiền xử lý, kiểm tra giới hạn token và suy luận độ khó câu hỏi."""
        if not self._loaded:
            raise ModelUnavailableError(
                "Mô hình PhoBERT chưa được tải. Hãy kiểm tra bộ mô hình tại MODEL_DIR."
            )

        normalized, segmented = preprocess_for_phobert(raw_question)

        return self._predict_with_phobert(normalized, segmented)

    def _predict_with_phobert(self, normalized: str, segmented: str) -> PredictionResult:
        """Suy luận thực bằng PhoBERT + kiểm tra chặt số lượng token (BR-05)."""
        import torch

        try:
            untruncated_ids = self._tokenizer.encode(segmented, truncation=False)
        except Exception as exc:  # noqa: BLE001
            raise ModelUnavailableError("Lỗi trong quá trình tokenization câu hỏi.") from exc

        if len(untruncated_ids) > self._max_length:
            raise QuestionTooLongError(
                f"Câu hỏi sau khi tách từ có {len(untruncated_ids)} tokens, vượt quá giới hạn tối đa {self._max_length} tokens của PhoBERT."
            )

        try:
            encoding = self._tokenizer(
                segmented,
                max_length=self._max_length,
                padding="max_length",
                truncation=False,
                return_tensors="pt",
            )
            with torch.no_grad():
                logits = self._model(
                    encoding["input_ids"].to(self._device),
                    encoding["attention_mask"].to(self._device),
                )
                probs = torch.softmax(logits, dim=1).squeeze(0).cpu().tolist()
        except Exception as exc:  # noqa: BLE001
            raise ModelUnavailableError("Xảy ra lỗi trong quá trình suy luận mô hình PhoBERT.") from exc

        prob_map = {
            self._label_map[i].value: round(float(probs[i]), 4)
            for i in range(len(probs))
        }
        best_idx = max(range(len(probs)), key=lambda i: probs[i])
        return PredictionResult(
            normalized_text=normalized,
            segmented_text=segmented,
            predicted_label=self._label_map[best_idx],
            confidence=round(float(probs[best_idx]), 4),
            probabilities=prob_map,
        )
