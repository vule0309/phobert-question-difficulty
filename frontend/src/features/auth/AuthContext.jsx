import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured } from "../../shared/config/env";
import { supabase } from "../../shared/lib/supabaseClient";

const AuthContext = createContext(null);

/**
 * AuthProvider quản lý vòng đời phiên đăng nhập qua Supabase Auth SDK
 * (FR-01 Đăng ký, FR-02 Đăng nhập, FR-03 Đăng xuất, BR-01, BR-10).
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data?.session ?? null);
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (isMounted) {
        setSession(nextSession ?? null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  /**
   * FR-01: Đăng ký tài khoản (không gửi confirm_password tới Supabase Auth).
   */
  async function signUp({ email, password }) {
    if (!supabase) {
      throw new Error("Tính năng này hiện chưa sẵn sàng. Vui lòng thử lại sau.");
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      const message = error.code === "weak_password"
        ? "Mật khẩu chưa đủ mạnh. Hãy chọn mật khẩu khác."
        : "Chưa thể tạo tài khoản. Hãy kiểm tra thông tin và thử lại.";
      throw new Error(message);
    }
    return {
      user: data.user,
      needsEmailConfirmation: !data.session,
    };
  }

  /**
   * FR-02: Đăng nhập bằng email và mật khẩu.
   */
  async function signIn({ email, password }) {
    if (!supabase) {
      throw new Error("Tính năng này hiện chưa sẵn sàng. Vui lòng thử lại sau.");
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      const messages = {
        invalid_credentials: "Email hoặc mật khẩu chưa đúng.",
        email_not_confirmed: "Vui lòng kiểm tra hộp thư và xác nhận email trước khi đăng nhập.",
      };
      throw new Error(messages[error.code] || "Chưa thể đăng nhập. Vui lòng thử lại sau.");
    }
    setSession(data.session);
    return data.session;
  }

  /**
   * FR-03: Đăng xuất và xóa phiên xác thực khỏi ứng dụng.
   */
  async function signOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
  }

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      accessToken: session?.access_token ?? null,
      isAuthenticated: Boolean(session?.access_token),
      isSupabaseConfigured,
      loading,
      signUp,
      signIn,
      signOut,
    }),
    [session, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth phải được gọi bên trong AuthProvider.");
  }
  return ctx;
}
