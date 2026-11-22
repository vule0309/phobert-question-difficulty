# Hệ thống Đánh giá Độ khó Câu hỏi các môn Lý luận Đại cương (PhoBERT NLP)

Đồ án Chuyên ngành 2 — Khoa Khoa học Máy tính, Trường Đại học CNTT & Truyền thông Việt - Hàn (VKU).

## 1. Kiến trúc 4 tầng tuân thủ tài liệu đặc tả

- **Tầng 1 — Frontend (`frontend/`)**: React 18 + Vite + Tailwind CSS + Supabase Auth SDK.
  - Đăng ký (`FR-01`), Đăng nhập (`FR-02`), Đăng xuất (`FR-03`).
  - Nhập câu hỏi và chỉ gửi suy luận khi nhấn nút **"Đánh giá câu hỏi"** (`FR-04`, `BR-04`).
  - Hiển thị nhãn (`Dễ` / `Trung bình` / `Khó`), điểm tin cậy Softmax 3 lớp và trạng thái lưu lịch sử (`FR-07`, `BR-12`).
  - Xem, tìm kiếm, lọc và xem chi tiết lịch sử đánh giá cá nhân (`FR-09`, `BR-08`).
- **Tầng 2 — Backend API (`backend/`)**: FastAPI + Uvicorn + Pydantic v2 (Clean Modular Architecture).
  - `GET /api/v1/health`: Kiểm tra trạng thái máy chủ, mô hình PhoBERT và cấu hình Supabase.
  - `POST /api/v1/evaluations`: Xác minh Bearer JWT từ Supabase (`BR-01`, `BR-02`, `BR-09`), kiểm tra câu hỏi & giới hạn token (`BR-03`, `BR-05`), suy luận PhoBERT (`FR-06`) và tự động lưu lịch sử (`FR-08`).
  - `GET /api/v1/evaluations`: Truy vấn lịch sử đánh giá của chính tài khoản đang đăng nhập (`FR-09`).
- **Tầng 3 — AI / NLP (`backend/app/services/`)**:
  - `preprocessing.py`: Chuẩn hóa Unicode NFC, xóa tiền tố `Câu X:` và tách từ bằng `PyVi` nhất quán 100% với notebook `train_difficulty_predictor_phobert_1.ipynb` (`NFR-05`).
  - `phobert_service.py`: Nạp Singleton checkpoint `DifficultyPredictor` (`model.pt`, `model_config.json`, `label_map.json`, `encoder_config/`, `tokenizer/`).
- **Tầng 4 — Cơ sở dữ liệu (`supabase/schema.sql`)**:
  - Bảng `public.evaluations` liên kết khóa ngoại `user_id -> auth.users(id) ON DELETE CASCADE`, composite index `(user_id, created_at DESC)` và bật **Row Level Security (RLS)** (`auth.uid() = user_id`).

## 2. Cấu trúc thư mục

```text
phobert-question-difficulty-web/
├── supabase/
│   └── schema.sql                   # SQL tạo bảng evaluations, index & chính sách RLS
├── backend/
│   ├── app/
│   │   ├── main.py                  # Entrypoint FastAPI, Lifespan Singleton, CORS, Error handlers
│   │   ├── core/                    # config.py, exceptions.py, security.py (JWT Supabase)
│   │   ├── schemas/                 # evaluation.py (Pydantic v2 Request/Response)
│   │   ├── services/                # preprocessing.py, phobert_service.py, evaluation_service.py
│   │   ├── repositories/            # evaluation_repo.py (Supabase PostgREST + SQLite local test)
│   │   └── api/v1/                  # router.py, health.py, evaluations.py
│   ├── model_artifacts/best_model/  # Đặt checkpoint xuất từ Colab vào đây
│   ├── tests/test_api.py            # Kiểm thử tự động FR-04..FR-09 & BR-01..BR-12
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── config/env.js
    │   ├── lib/supabaseClient.js
    │   ├── services/evaluationApi.js
    │   ├── context/AuthContext.jsx
    │   ├── components/              # layout/, common/, evaluation/, history/
    │   └── pages/                   # LoginPage, RegisterPage, EvaluatePage, HistoryPage
    ├── package.json
    └── .env.example
```

## 3. Hướng dẫn cài đặt & chạy trên Windows

### Bước 1: Khởi tạo cơ sở dữ liệu Supabase
1. Tạo project mới trên [Supabase](https://supabase.com/).
2. Mở **SQL Editor**, dán toàn bộ nội dung tệp `supabase/schema.sql` và nhấn **Run**.
3. Vào **Project Settings -> API** để lấy `Project URL` và `anon public key`.

### Bước 2: Chạy Backend FastAPI
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
```
Mở `backend/.env` và điền `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- Đặt thư mục `best_model/` (gồm `model.pt`, `model_config.json`, `label_map.json`, `encoder_config/`, `tokenizer/` xuất từ `train_difficulty_predictor_phobert_1.ipynb`) vào `backend/model_artifacts/best_model/`.
- Nếu muốn chạy thử giao diện trước khi tải `model.pt` từ Colab, tạm đặt `ALLOW_DEMO_FALLBACK=true` trong `backend/.env`.

Khởi chạy server:
```powershell
uvicorn app.main:app --reload --port 8000
```
Mở Swagger UI kiểm tra tại: `http://localhost:8000/docs`.

Chạy bộ kiểm thử tự động:
```powershell
python -m unittest discover -s tests -v
# hoặc: pytest -v
```

### Bước 3: Chạy Frontend React + Vite
```powershell
cd frontend
npm install
copy .env.example .env
```
Mở `frontend/.env` và điền `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL=http://localhost:8000`.

Khởi chạy giao diện:
```powershell
npm run dev
```
Truy cập ứng dụng tại `http://localhost:5173`.
