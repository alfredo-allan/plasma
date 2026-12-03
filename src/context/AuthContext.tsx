"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import type { User } from "@/types/user";
import { createPersistedStore } from "@/lib/createPersistedStore";
import { SESSION_EXPIRED_EVENT } from "@/lib/apiClient";
import { logoutRequest, meRequest, recoverSessionRequest } from "@/lib/auth";

/*
 * Sessão de UI (portada do Scathon `src/context/AuthContext.tsx`).
 *
 * O que fica no localStorage (`plasma:session`) é só o `user` (pra
 * desenhar avatar/nome sem esperar a rede) e o valor de CSRF em `token` -
 * NUNCA o JWT. O JWT vive num cookie httpOnly que nenhum JavaScript lê (nem
 * um script injetado por XSS). Isso aqui é estado de interface: quem
 * realmente decide acesso é o backend (cookie httpOnly) e, pro `/admin`, o
 * `src/middleware.ts` (cookie assinado `plasma_session`).
 */

interface AuthSession {
  /** Valor de CSRF da sessão - NÃO é o JWT (ver comentário acima) */
  token: string | null;
  user: User | null;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /**
   * `false` até o React hidratar e ler o localStorage. Telas protegidas
   * esperam isso antes de decidir "não está logado -> manda pro login",
   * senão redirecionariam todo mundo no primeiro render (que é o do servidor,
   * sempre deslogado).
   */
  isReady: boolean;
  /** `token` = csrfToken da resposta de login/cadastro (nunca o JWT) */
  login: (token: string, user: User) => void;
  logout: () => void;
  /** Troca só o `user` (ex.: depois de editar o perfil) */
  updateUser: (user: User) => void;
}

const EMPTY_SESSION: AuthSession = { token: null, user: null };

const authStore = createPersistedStore<AuthSession>("plasma:session", EMPTY_SESSION);

const noopSubscribe = () => () => {};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);
  const noticeRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);
  const validatedRef = useRef(false);

  const session = useSyncExternalStore(
    authStore.subscribe,
    authStore.getSnapshot,
    authStore.getServerSnapshot,
  );
  // no MESMO componente da sessão: os dois viram "cliente" no mesmo render
  const isReady = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const login = useCallback((token: string, user: User) => {
    authStore.setValue({ token, user });
  }, []);

  const updateUser = useCallback((user: User) => {
    authStore.setValue((current) => (current.token ? { token: current.token, user } : current));
  }, []);

  const logout = useCallback(() => {
    authStore.setValue(EMPTY_SESSION);
    // Fire-and-forget (logout é chamado de cliques simples): apaga o cookie
    // assinado de /admin (Next) e o cookie httpOnly do backend.
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    logoutRequest().catch(() => {});
  }, []);

  const goToLogin = useCallback(() => {
    if (redirectTimerRef.current !== null) {
      window.clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = null;
    }
    noticeRef.current = false;
    setSessionExpiredNotice(false);
    router.replace("/login");
  }, [router]);

  // 401 em qualquer chamada autenticada -> encerra a sessão num lugar só
  useEffect(() => {
    function handleSessionExpired() {
      if (noticeRef.current) return;
      noticeRef.current = true;
      logout();
      setSessionExpiredNotice(true);
      redirectTimerRef.current = window.setTimeout(goToLogin, 2200);
    }
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [goToLogin, logout]);

  useEffect(
    () => () => {
      if (redirectTimerRef.current !== null) window.clearTimeout(redirectTimerRef.current);
    },
    [],
  );

  // Ao abrir o site com uma sessão salva, confere UMA vez no backend se o
  // cookie ainda vale (e atualiza nome/foto). Cookie morto -> 401 ->
  // SESSION_EXPIRED_EVENT -> fluxo acima. (Extra em relação ao Scathon: lá
  // a sessão morta só era descoberta na primeira chamada autenticada.)
  useEffect(() => {
    if (!isReady || validatedRef.current || !session.token) return;
    validatedRef.current = true;
    meRequest(session.token)
      .then((fresh) => updateUser(fresh))
      .catch(() => {
        // 401 já foi tratado pelo evento; rede fora do ar não derruba ninguém
      });
  }, [isReady, session.token, updateUser]);

  // iPhone/Safari: o ITP apaga o localStorage de site não visitado em 7
  // dias, mas o cookie httpOnly da sessão (30 dias, renovado com o uso)
  // continua valendo. O cookie-aviso `plasma_logged` (sem segredo, só "1")
  // diz que vale tentar: recupera usuário + CSRF pelo `/auth/me` sem pedir
  // login de novo. Quem nunca logou não tem o aviso e não gera chamada.
  const recoveredRef = useRef(false);
  useEffect(() => {
    if (!isReady || recoveredRef.current || session.token) return;
    if (!document.cookie.split("; ").includes("plasma_logged=1")) return;
    recoveredRef.current = true;
    validatedRef.current = true; // acabou de vir do backend
    void recoverSessionRequest().then((result) => {
      if (result) login(result.token, result.user);
    });
  }, [isReady, session.token, login]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session.user,
      token: session.token,
      isAuthenticated: Boolean(session.token && session.user),
      isAdmin: session.user?.role === "admin",
      isReady,
      login,
      logout,
      updateUser,
    }),
    [session, isReady, login, logout, updateUser],
  );

  return (
    <>
      <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
      {sessionExpiredNotice && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-expired-title"
          aria-describedby="session-expired-description"
        >
          <div className="w-full max-w-md border-2 border-black bg-brand-gray p-6 shadow-[6px_6px_0_#000]">
            <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Segurança da conta</p>
            <h2 id="session-expired-title" className="mt-2 font-sans text-2xl uppercase text-black">
              Sua sessão expirou
            </h2>
            <p id="session-expired-description" className="mt-3 text-sm leading-6 text-zinc-700">
              Por segurança, sua sessão foi encerrada. Você será levado para entrar de novo.
            </p>
            <button
              type="button"
              onClick={goToLogin}
              className="mt-6 w-full border-2 border-black bg-brand-plasma px-4 py-3 font-bold text-white transition-colors hover:bg-black"
            >
              Ir para o login
            </button>
          </div>
        </div>
      )}
    </>
  );
}
