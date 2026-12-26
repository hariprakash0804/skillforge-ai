'use client';

import type {
  AuthUser,
  OrganizationAuthResponse,
  OrganizationLoginResponse,
  UserRole,
} from '@skillforge/shared-types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  loginOrganizationRequest,
  loginRequest,
  logoutAllRequest,
  logoutRequest,
  refreshSessionRequest,
  registerOrganizationRequest,
  registerRequest,
  type LoginPayload,
  type OrganizationRegisterPayload,
  type RegisterPayload,
} from '@/services/auth';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (payload: LoginPayload) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<AuthUser>;
  loginOrganization: (payload: LoginPayload) => Promise<OrganizationLoginResponse>;
  registerOrganization: (
    payload: OrganizationRegisterPayload,
  ) => Promise<OrganizationAuthResponse>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      try {
        const data = await refreshSessionRequest();
        if (active) {
          setUser(data.user);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    };

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const data = await loginRequest(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthUser> => {
    const data = await registerRequest(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const loginOrganization = useCallback(
    async (payload: LoginPayload): Promise<OrganizationLoginResponse> => {
      const data = await loginOrganizationRequest(payload);
      setUser(data.user);
      return data;
    },
    [],
  );

  const registerOrganization = useCallback(
    async (payload: OrganizationRegisterPayload): Promise<OrganizationAuthResponse> => {
      const data = await registerOrganizationRequest(payload);
      setUser(data.user);
      return data;
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    await logoutRequest();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async (): Promise<void> => {
    await logoutAllRequest();
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      return roles.includes(user.role);
    },
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      login,
      register,
      loginOrganization,
      registerOrganization,
      logout,
      logoutAll,
      hasRole,
    }),
    [user, isLoading, login, register, loginOrganization, registerOrganization, logout, logoutAll, hasRole],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
