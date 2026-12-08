import { createContext } from 'react';
import type { LoginRequest, UserResponse } from '@/types/auth';

export interface AuthState {
  user: UserResponse | null;
  isLoading: boolean;
  /** Demo-mode only: auto-login exhausted its retries (e.g. mid daily reset). */
  demoAuthFailed: boolean;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => void;
  /** Demo-mode only: re-attempt auto-login from the "warming up" screen. */
  retryDemoLogin: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);
