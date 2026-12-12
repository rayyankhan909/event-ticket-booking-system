import { createContext, useContext, useEffect, useState } from "react";
import { authApi } from "../api/authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("onshow_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [token, setToken] = useState(() => localStorage.getItem("onshow_token"));
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("onshow_token")));

  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const me = await authApi.getMe();
        if (active) {
          setUser(me);
          localStorage.setItem("onshow_user", JSON.stringify(me));
        }
      } catch {
        if (active) {
          localStorage.removeItem("onshow_token");
          localStorage.removeItem("onshow_user");
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    hydrateSession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (credentials) => {
    const result = await authApi.login(credentials);
    localStorage.setItem("onshow_token", result.access_token);
    localStorage.setItem("onshow_user", JSON.stringify(result.user));
    setToken(result.access_token);
    setUser(result.user);
    return result.user;
  };

  const register = async (payload) => {
    return authApi.register(payload);
  };

  const logout = () => {
    localStorage.removeItem("onshow_token");
    localStorage.removeItem("onshow_user");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token && user),
        isAdmin: user?.role === "ADMIN",
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
