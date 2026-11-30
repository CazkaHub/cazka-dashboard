import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  clearAuthTokens,
  getStoredAccessToken,
  getStoredRefreshToken,
  setAuthFailureHandler,
  setAuthTokens,
} from '@/services/apiClient';
import { authApi } from '@/services/cazkaApi';
import type { AuthUser } from '@/types/api';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshProfile = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setIsLoading(false);
      return;
    }
    try {
      const res = await authApi.me();
      setUser(res.data);
    } catch {
      clearAuthTokens();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    setAuthFailureHandler(() => {
      setUser(null);
    });
    void refreshProfile();
    return () => {
      setAuthFailureHandler(null);
    };
  }, [refreshProfile]);

  const login = useCallback(async (username: string, password: string) => {
    const loginRes = await authApi.login(username.trim(), password);
    setAuthTokens(loginRes.data.accessToken, loginRes.data.refreshToken);
    if (loginRes.data.user) {
      setUser(loginRes.data.user);
    }
    try {
      const meRes = await authApi.me();
      setUser(meRes.data);
    } catch {
      if (!loginRes.data.user) {
        clearAuthTokens();
        throw new Error('Failed to load user profile');
      }
    }
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = getStoredRefreshToken();
    try {
      await authApi.logout(refreshToken);
    } catch {
      // Clear local session even if backend logout fails
    } finally {
      clearAuthTokens();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
