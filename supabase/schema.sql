-- ============================================================================
-- HỆ THỐNG ĐÁNH GIÁ ĐỘ KHÓ CÂU HỎI CÁC MÔN LÝ LUẬN ĐẠI CƯƠNG (PhoBERT NLP)
-- Tệp khởi tạo cơ sở dữ liệu trên Supabase PostgreSQL
-- Tham chiếu tài liệu: Giai đoạn 4 — Thiết kế ERD & Cơ sở dữ liệu (vu/erd.docx)
-- ============================================================================

-- Đảm bảo extension sinh UUID khả dụng
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tạo bảng public.evaluations lưu lịch sử đánh giá theo từng tài khoản
--    Quan hệ 1 - N với auth.users (do Supabase Auth quản lý)
CREATE TABLE IF NOT EXISTS public.evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL CHECK (char_length(btrim(question_text)) > 0),
    predicted_label VARCHAR(20) NOT NULL CHECK (predicted_label IN ('Dễ', 'Trung bình', 'Khó')),
    confidence DOUBLE PRECISION NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Chỉ mục kết hợp tối ưu truy vấn lịch sử theo tài khoản từ mới đến cũ
--    (Mục 5.4 — Thiết kế chỉ mục trong erd.docx)
CREATE INDEX IF NOT EXISTS idx_evaluations_user_created
    ON public.evaluations (user_id, created_at DESC);

-- 3. Bật Row Level Security (RLS) bảo đảm riêng tư dữ liệu (NFR-02, BR-08)
ALTER TABLE public.evaluations ENABLE ROW LEVEL SECURITY;

-- 4. Chính sách RLS: Người dùng chỉ được xem bản ghi của chính mình
DROP POLICY IF EXISTS "Users can view own evaluations" ON public.evaluations;
CREATE POLICY "Users can view own evaluations"
    ON public.evaluations
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- 5. Chính sách RLS: Người dùng chỉ được thêm bản ghi gắn với user_id của chính mình
DROP POLICY IF EXISTS "Users can insert own evaluations" ON public.evaluations;
CREATE POLICY "Users can insert own evaluations"
    ON public.evaluations
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- 6. Chính sách RLS: Người dùng chỉ được xóa bản ghi của chính mình
DROP POLICY IF EXISTS "Users can delete own evaluations" ON public.evaluations;
CREATE POLICY "Users can delete own evaluations"
    ON public.evaluations
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

GRANT DELETE ON public.evaluations TO authenticated;

-- Ghi chú:
-- - Backend FastAPI chuyển tiếp Bearer JWT của người dùng khi gọi Supabase PostgREST,
--   do đó RLS được thực thi đồng thời ở cả tầng ứng dụng và tầng cơ sở dữ liệu.
