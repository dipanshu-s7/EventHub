import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../api/auth.api";
import { TOKEN_STORAGE_KEY } from "../api/axios";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const persistSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setUser(null);
      setLoading(false);
      return null;
    }

    try {
      const response = await authApi.getMe();
      const freshUser = response?.data?.user || null;
      setUser(freshUser);
      return freshUser;
    } catch {
      logout();
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener("eventhub:unauthorized", handleUnauthorized);
    return () => window.removeEventListener("eventhub:unauthorized", handleUnauthorized);
  }, [logout]);

  const register = useCallback(async ({ name, email, password }) => {
    return authApi.register({ name, email, password });
  }, []);

  const verifyOtp = useCallback(
    async ({ email, otp }) => {
      const response = await authApi.verifyOtp({ email, otp });
      const { token: nextToken, user: nextUser } = response.data || {};
      if (nextToken && nextUser) {
        persistSession(nextToken, nextUser);
      }
      return response;
    },
    [persistSession]
  );

  const resendOtp = useCallback(async ({ email, action }) => {
    return authApi.resendOtp({ email, action });
  }, []);

  const login = useCallback(
    async ({ email, password }) => {
      const response = await authApi.login({ email, password });
      const { token: nextToken, user: nextUser } = response.data || {};
      if (nextToken && nextUser) {
        persistSession(nextToken, nextUser);
      }
      return response;
    },
    [persistSession]
  );

  const forgotPassword = useCallback(async ({ email }) => {
    return authApi.forgotPassword({ email });
  }, []);

  const resetPassword = useCallback(async ({ email, otp, newPassword }) => {
    return authApi.resetPassword({ email, otp, newPassword });
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      isOrganizer: user?.role === "organizer",
      isAdmin: user?.role === "admin",
      register,
      verifyOtp,
      resendOtp,
      login,
      forgotPassword,
      resetPassword,
      logout,
      refreshMe,
    }),
    [
      user,
      token,
      loading,
      register,
      verifyOtp,
      resendOtp,
      login,
      forgotPassword,
      resetPassword,
      logout,
      refreshMe,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
