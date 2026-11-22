from enum import Enum


class DifficultyLabel(str, Enum):
    """Ba nhãn độ khó chuẩn theo đặc tả hệ thống (BR-06)."""

    EASY = "Dễ"
    MEDIUM = "Trung bình"
    HARD = "Khó"
