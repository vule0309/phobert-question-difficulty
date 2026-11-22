import { Loader2, UserPlus } from "lucide-react";
import { BrandLogo } from "../components/common/BrandLogo";
import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { AlertBanner } from "../components/common/AlertBanner";
import { useAuth } from "../context/AuthContext";

/**
 * Trang Đăng ký tài khoản (FR-01).
 * Quy tắc: confirm_password chỉ kiểm tra tại giao diện, không gửi lên Supabase Auth.
 */
export function RegisterPage() {
  const { isAuthenticated, isSupabaseConfigured, signUp } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/evaluate" replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!email.trim()) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (password.length < 6) {
      setError("Mật khẩu phải có ít nhất 6 ký tự theo chính sách Supabase Auth.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không trùng khớp.");
      return;
    }

    setSubmitting(true);
    try {
      const { needsEmailConfirmation } = await signUp({ email, password });
      if (needsEmailConfirmation) {
        setSuccessMsg(
          "Đăng ký thành công! Vui lòng kiểm tra hộp thư để xác nhận email trước khi đăng nhập."
        );
      } else {
        navigate("/evaluate", { replace: true });
      }
    } catch (err) {
      setError(err.message || "Không thể đăng ký tài khoản. Vui lòng thử lại.");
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
          <h1 className="mt-4 text-xl font-extrabold text-slate-900">Tạo tài khoản mới</h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Đăng ký tài khoản để đánh giá độ khó câu hỏi và lưu lịch sử cá nhân
          </p>
        </div>

        {!isSupabaseConfigured && (
          <AlertBanner
            variant="warning"
            title="Chưa cấu hình Supabase"
            message="Hãy tạo tệp frontend/.env từ .env.example để kích hoạt đăng ký tài khoản qua Supabase Auth."
          />
        )}

        {error && <AlertBanner variant="error" message={error} />}
        {successMsg && <AlertBanner variant="success" message={successMsg} />}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg_email" className="block text-xs font-semibold text-slate-700">
              Email
            </label>
            <input
              id="reg_email"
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
            <label htmlFor="reg_password" className="block text-xs font-semibold text-slate-700">
              Mật khẩu
            </label>
            <input
              id="reg_password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="confirm_password" className="block text-xs font-semibold text-slate-700">
              Xác nhận mật khẩu
            </label>
            <input
              id="confirm_password"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu"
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
                <span>Đang tạo tài khoản...</span>
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" />
                <span>Đăng ký tài khoản</span>
              </>
            )}
          </button>
        </form>

        <p className="text-center text-xs text-slate-600">
          Đã có tài khoản?{" "}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}
