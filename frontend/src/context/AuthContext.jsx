import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { isSupabaseConfigured } from "../config/env";
import { supabase } from "../lib/supabaseClient";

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
      throw new Error("Supabase chưa được cấu hình trong tệp frontend/.env.");
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message || "Đăng ký tài khoản không thành công.");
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
      throw new Error("Supabase chưa được cấu hình trong tệp frontend/.env.");
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message || "Email hoặc mật khẩu không chính xác.");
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
