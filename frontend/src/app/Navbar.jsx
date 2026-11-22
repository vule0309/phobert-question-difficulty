import { History, LogOut, Sparkles } from "lucide-react";
import { BrandLogo } from "../shared/ui/BrandLogo";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";

export function Navbar() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate("/login", { replace: true });
  }

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <NavLink to="/evaluate" className="flex items-center gap-2.5">
            <BrandLogo className="h-9 w-9 shrink-0 drop-shadow-xs" />
            <div className="leading-tight">
              <p className="text-sm font-bold text-slate-900">Đánh giá độ khó</p>
              <p className="hidden text-xs text-slate-500 sm:block">
                Đánh giá độ khó câu hỏi lý luận đại cương
              </p>
            </div>
          </NavLink>

          <nav className="flex items-center gap-1" aria-label="Điều hướng chính">
            <NavLink to="/evaluate" className={navLinkClass}>
              <Sparkles className="h-4 w-4" />
              <span>Đánh giá câu hỏi</span>
            </NavLink>
            <NavLink to="/history" className={navLinkClass}>
              <History className="h-4 w-4" />
              <span>Lịch sử cá nhân</span>
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user?.email && (
            <span
              className="hidden max-w-[220px] truncate rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700 md:inline-block"
              title={user.email}
            >
              {user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    </header>
  );
}
