"use client";

import type { Session, User } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";

export type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  configured: boolean;
};

const AuthContext = createContext<AuthState>({
  session: null,
  user: null,
  loading: isSupabaseConfigured(),
  configured: isSupabaseConfigured(),
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({
    session: null,
    user: null,
    loading: isSupabaseConfigured(),
    configured: isSupabaseConfigured(),
  });

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      return;
    }
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setState({
          session: data.session,
          user: data.session?.user ?? null,
          loading: false,
          configured: true,
        });
      })
      .catch(() => {
        if (!active) return;
        setState({
          session: null,
          user: null,
          loading: false,
          configured: true,
        });
      });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setState({
        session,
        user: session?.user ?? null,
        loading: false,
        configured: true,
      });
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  return useContext(AuthContext);
}
