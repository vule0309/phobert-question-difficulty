import { Loader2, LogIn } from "lucide-react";
import { BrandLogo } from "../components/common/BrandLogo";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertBanner } from "../components/common/AlertBanner";
import { useAuth } from "../context/AuthContext";

/**
 * Trang Đăng nhập (FR-02).
 */
export function LoginPage() {
  const { isAuthenticated, isSupabaseConfigured, signIn } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/evaluate" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Vui lòng nhập đầy đủ email và mật khẩu.");
      return;
    }

    setSubmitting(true);
    try {
      await signIn({ email, password });
      navigate("/evaluate", { replace: true });
    } catch (err) {
      setError(err.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-10">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto flex justify-center">
            <BrandLogo className="h-12 w-12 drop-shadow-sm" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">Đăng nhập hệ thống</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Hệ thống đánh giá độ khó câu hỏi các môn lý luận đại cương bằng PhoBERT NLP
          </p>
        </div>

        {!isSupabaseConfigured && (
          <AlertBanner
            variant="warning"
            title="Chưa cấu hình Supabase"
            message="Hãy tạo tệp frontend/.env từ .env.example và điền VITE_SUPABASE_URL cùng VITE_SUPABASE_ANON_KEY."
          />
        )}

        {error && <AlertBanner variant="error" message={error} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-700">
              Email tài khoản
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sinhvien@vku.udn.vn"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700">
              Mật khẩu
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang xác thực...</span>
              </>
            ) : (
              <>
                <LogIn className="h-4 w-4" />
                <span>Đăng nhập</span>
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Chưa có tài khoản?{" "}
          <Link to="/register" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}
