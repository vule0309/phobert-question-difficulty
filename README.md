# Đánh giá độ khó câu hỏi lý luận đại cương

Ứng dụng web dùng **PhoBERT** để phân loại câu hỏi tiếng Việt thành **Dễ**, **Trung bình** hoặc **Khó**. Người dùng có thể đăng nhập, đánh giá từng câu hỏi và tra cứu lịch sử của tài khoản mình.

## Tính năng

- Đăng ký, đăng nhập và đăng xuất qua Supabase Auth.
- Nhập câu hỏi hoặc chọn câu mẫu để xem nhãn dự đoán và điểm Softmax của ba lớp.
- Tự động lưu kết quả đánh giá. Giao diện hiển thị trạng thái lưu cùng kết quả.
- Xem, tìm kiếm, lọc và xóa lịch sử đánh giá cá nhân. Có thể xóa từng câu hoặc toàn bộ lịch sử của tài khoản.
- Đánh giá hàng loạt từ Excel (.xlsx) hoặc CSV UTF-8 (.csv). Đặt tên cột là `cau_hoi` và ghi mỗi câu trên một dòng. Excel dùng trang tính đầu tiên. Hệ thống trả file kết quả Excel và ghi lỗi từng dòng vào cột `loi`. Lịch sử chỉ lưu đánh giá từng câu.

## Công nghệ


| Thành phần                     | Công nghệ                                              |
| ---------------------------------- | ---------------------------------------------------------- |
| Frontend                         | React, Vite, Tailwind CSS, React Router                  |
| Backend                          | FastAPI, Uvicorn, Pydantic                               |
| Xử lý ngôn ngữ và suy luận | PhoBERT, PyTorch, Transformers, PyVi                     |
| Xác thực và dữ liệu         | Supabase Auth, PostgreSQL, PostgREST, Row Level Security |

## Chạy cục bộ

Cần Python với `pip`, Node.js với `npm`, một project Supabase và bộ mô hình PhoBERT đã xuất. Các lệnh dưới đây dùng **PowerShell trên Windows**. Bắt đầu từ thư mục gốc của repo.

### 1. Thiết lập Supabase

1. Chạy [`supabase/schema.sql`](supabase/schema.sql) trong SQL Editor của project Supabase. Script tạo bảng lịch sử, chỉ mục và chính sách Row Level Security theo tài khoản.
2. Lấy **Project URL** và **anon public key**. Dùng cùng một project Supabase cho cả frontend và backend. Các biến `VITE_*` được đưa vào bản build frontend, nên chỉ dùng khóa công khai ở đó.
3. Nếu bật xác nhận email, mở thư xác nhận tài khoản trước khi đăng nhập.

Với project Supabase đã thiết lập trước khi có tính năng xóa lịch sử, chạy lại [`supabase/schema.sql`](supabase/schema.sql) để bổ sung chính sách xóa theo tài khoản. Script giữ nguyên các bản ghi đã lưu.

### 2. Chuẩn bị bộ mô hình

Lấy bộ mô hình đã fine-tune từ nhóm và đặt các tệp trực tiếp trong `backend/model_artifacts/best_model/`:

```text
backend/model_artifacts/best_model/
├── model.pt
├── model_config.json
├── label_map.json
├── encoder_config/
└── tokenizer/
```

Nhóm huấn luyện mô hình bên ngoài repo. Git theo dõi `.gitkeep` để tạo sẵn thư mục khi clone. `MODEL_DIR` mặc định trỏ đến `./model_artifacts/best_model` tính từ thư mục chạy backend.

### 3. Khởi động backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Điền `SUPABASE_URL` và `SUPABASE_ANON_KEY` trong [file cấu hình backend](backend/.env.example) đã sao chép thành `backend/.env`. Dùng `AUTH_MODE=supabase`, `DB_MODE=supabase` và `ALLOW_DEMO_FALLBACK=false` để chạy với Supabase và checkpoint thật.

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- [Swagger UI](http://localhost:8000/docs)
- [API health](http://localhost:8000/api/v1/health). Kiểm tra `model_mode` có giá trị `phobert` và `phobert_loaded` là `true`.

### 4. Khởi động frontend

Mở terminal thứ hai tại thư mục gốc của repo.

```powershell
cd frontend
npm ci
Copy-Item .env.example .env
```

Điền `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` trong `frontend/.env` theo [file mẫu frontend](frontend/.env.example). Giữ `VITE_API_BASE_URL=http://localhost:8000` nếu dùng cổng backend mặc định.

```powershell
npm run dev
```

Mở [http://localhost:5173](http://localhost:5173), đăng ký hoặc đăng nhập, rồi gửi một câu hỏi mẫu. Nếu Vite chạy trên cổng khác, thêm origin tương ứng vào `CORS_ORIGINS` trong `backend/.env`.

## API


| Phương thức | Endpoint                              | Xác thực | Mô tả                                                                                  |
| ---------------- | --------------------------------------- | ------------ | ------------------------------------------------------------------------------------------ |
| GET            | `/api/v1/health`                      | Công khai | Trạng thái API, mô hình và cấu hình Supabase                                      |
| POST           | `/api/v1/evaluations`                 | Bearer JWT | Nhận `question_text`, phân loại độ khó và lưu kết quả                          |
| POST           | `/api/v1/evaluations/batch`           | Bearer JWT | Nhận trường multipart `file` (tối đa 100 dòng, 2 MB) và trả file Excel kết quả |
| GET            | `/api/v1/evaluations`                 | Bearer JWT | Lấy lịch sử đánh giá của tài khoản đang đăng nhập                           |
| DELETE         | `/api/v1/evaluations/{evaluation_id}` | Bearer JWT | Xóa bản ghi lịch sử có ID tương ứng của tài khoản đang đăng nhập (204)    |
| DELETE         | `/api/v1/evaluations`                 | Bearer JWT | Xóa toàn bộ lịch sử của tài khoản đang đăng nhập (204)                       |

## Cấu trúc repo

```text
phobert-question-difficulty/
├── backend/
│   ├── app/
│   │   ├── main.py                  # Khởi tạo FastAPI và nạp mô hình
│   │   ├── api/v1/                  # Đăng ký router và endpoint health
│   │   ├── core/                    # Cấu hình, xác thực và lỗi dùng chung
│   │   ├── inference/               # Tiền xử lý và suy luận PhoBERT
│   │   └── modules/evaluations/     # Router, schema, service và repository
│   ├── model_artifacts/best_model/
│   └── tests/
├── frontend/
│   ├── public/
│   └── src/
│       ├── app/                     # Router, layout và CSS toàn cục
│       ├── features/                # auth, evaluation và history
│       └── shared/                  # UI, cấu hình và client dùng chung
└── supabase/
    └── schema.sql
```

Frontend gửi câu hỏi và JWT đến FastAPI. Service đánh giá gọi mô-đun suy luận và dùng repository để lưu lịch sử qua PostgREST. Chính sách RLS giới hạn quyền truy cập theo chủ tài khoản.

## Kiểm thử và build

Chạy bộ test API từ `backend/` sau khi cài dependency. Test dùng xác thực cục bộ, SQLite tạm và chế độ dự đoán demo.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Tạo bản build tĩnh từ `frontend/`. Vite xuất kết quả vào `frontend/dist/`.

```powershell
npm run build
```
