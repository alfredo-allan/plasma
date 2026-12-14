"use client";

import clsx from "clsx";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError, loginRequest, registerRequest, type AuthResult } from "@/lib/auth";
import { useAuth } from "@/lib/hooks/useAuth";
import { ShopButton } from "@/components/shop/ShopButton";
import { LogoMark } from "@/components/LogoMark";
import { ShoppingBag } from "lucide-react";
import { Field, FormAlert } from "./fields";
import { destinationFor, safeRedirect } from "./safeRedirect";

type Mode = "login" | "register";
type FieldErrors = Partial<Record<"email" | "password" | "displayName", string>>;

const IS_DEV = process.env.NODE_ENV !== "production";

/** Mensagem amigável a partir do `code` que a API (Flask ou mock) devolve */
function messageFor(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case "invalid_credentials":
        return "E-mail ou senha inválidos.";
      case "email_taken":
        return "Já existe uma conta com esse e-mail. Que tal entrar?";
      case "rate_limited":
        return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
      case "network_error":
        return "Não conseguimos falar com o servidor. Confira sua conexão.";
      case "validation_error":
        return "Confira os campos destacados.";
      default:
        return err.message;
    }
  }
  return "Algo deu errado. Tente de novo.";
}

/**
 * Tela de entrar / criar conta (fluxo do Scathon `<LoginView/>`):
 *  1. chama a API (`/api/v1/auth/login` ou `/register`) - o backend grava o
 *     cookie httpOnly com o JWT;
 *  2. guarda no <AuthContext/> SÓ o `csrfToken` + o usuário;
 *  3. manda o JWT, uma única vez, pro `/api/auth/login` do Next, que confere
 *     no backend e abre o cookie assinado que libera `/admin`;
 *  4. redireciona: `?from=` (se for caminho interno), senão painel/conta.
 */
export function LoginView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, isAdmin, isReady } = useAuth();

  const [mode, setMode] = useState<Mode>(searchParams.get("modo") === "cadastro" ? "register" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const from = safeRedirect(searchParams.get("from"));

  // Já logado? Não faz sentido ver o formulário.
  useEffect(() => {
    if (!isReady || !isAuthenticated || submitting) return;
    router.replace(destinationFor(from, isAdmin));
  }, [isReady, isAuthenticated, isAdmin, from, router, submitting]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setFieldErrors({});
  }

  async function finishSession(result: AuthResult) {
    // ORDEM IMPORTA: primeiro o cookie de /admin, DEPOIS a sessão de UI.
    // Assim que `login()` roda, header/navbar já desenham o link pro painel
    // e o Next pré-carrega `/admin` - se o cookie ainda não existisse, o
    // middleware responderia "vai pro login" e o Next guardaria essa
    // resposta, travando o redirecionamento logo abaixo.
    // Falhou? A sessão de UI segue valendo; só /admin fica fechado.
    try {
      await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: result.token }),
      });
    } catch {
      /* ignora - ver comentário acima */
    }
    login(result.csrfToken, result.user);
    router.replace(destinationFor(from, result.user.role === "admin"));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;

    // validação básica no cliente (o servidor valida de novo de qualquer jeito)
    const errs: FieldErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errs.email = "Digite um e-mail válido.";
    if (mode === "register") {
      if (!displayName.trim()) errs.displayName = "Como podemos te chamar?";
      if (password.length < 8) errs.password = "A senha precisa ter pelo menos 8 caracteres.";
    } else if (!password) {
      errs.password = "Digite sua senha.";
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;

    setSubmitting(true);
    setError(null);
    try {
      const result =
        mode === "login"
          ? await loginRequest(email.trim(), password)
          : await registerRequest({ email: email.trim(), password, displayName: displayName.trim() });
      await finishSession(result);
    } catch (err) {
      setError(messageFor(err));
      if (err instanceof ApiError && err.details) {
        const d = err.details;
        setFieldErrors({
          email: d.email?.[0],
          password: d.password?.[0],
          displayName: d.displayName?.[0],
        });
      }
      setSubmitting(false);
    }
  }

  return (
    <div className="grid overflow-hidden border-2 border-black bg-brand-gray shadow-[8px_8px_0_#000] lg:grid-cols-[1fr,1.1fr]">
      {/* Lado da marca */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-[#2b2a29] bg-texture p-10 text-white bg-blend-multiply lg:flex">
        <LogoMark className="size-16" />
        <div>
          <p className="entry-tagline font-sans leading-[0.95] ~text-4xl/6xl">Mais sorte que juízo.</p>
          <p className="mt-4 max-w-xs text-sm text-white/70">
            Sua conta guarda pedidos, favoritos e endereços - pra você voltar pra pista mais rápido.
          </p>
        </div>
        <LogoMark className="pointer-events-none absolute -bottom-16 -right-16 size-64 rotate-12 opacity-10" />
      </div>

      {/* Formulário */}
      <div className="flex flex-col gap-6 p-6 sm:p-10">
        {from === "/checkout" && (
          <div role="status" className="flex items-start gap-3 border-2 border-black bg-white p-4 text-sm shadow-[3px_3px_0_#DD3726]" data-testid="checkout-login-note">
            <ShoppingBag className="mt-0.5 size-5 shrink-0 text-brand-plasma" aria-hidden />
            <span>
              {searchParams.get("motivo") === "sessao" ? (
                <>
                  <strong>Sua sessão expirou</strong> antes de fechar o pedido - nada foi cobrado. Entre de novo e finalize: o carrinho continua
                  igualzinho.
                </>
              ) : (
                <>
                  <strong>Falta pouco pro seu pedido!</strong> Entre ou crie sua conta pra finalizar - é nela que você acompanha o pagamento e a
                  entrega. O carrinho continua salvo.
                </>
              )}
            </span>
          </div>
        )}
        <div role="tablist" aria-label="Entrar ou criar conta" className="grid grid-cols-2 border-2 border-black">
          {(["login", "register"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => switchMode(m)}
              className={clsx(
                "py-3 font-sans uppercase transition-colors ~text-sm/base",
                mode === m ? "bg-black text-white" : "bg-white text-black hover:bg-black/5",
              )}
            >
              {m === "login" ? "Entrar" : "Criar conta"}
            </button>
          ))}
        </div>

        <div>
          <h1 className="font-sans uppercase leading-none ~text-2xl/4xl">
            {mode === "login" ? "Bem-vindo de volta" : "Cola com a gente"}
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            {mode === "login"
              ? "Entre pra acompanhar seus pedidos e favoritos."
              : "Crie sua conta em menos de um minuto."}
          </p>
        </div>

        {error && <FormAlert>{error}</FormAlert>}

        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          {mode === "register" && (
            <Field
              label="Nome"
              name="displayName"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              error={fieldErrors.displayName}
              maxLength={120}
            />
          )}
          <Field
            label="E-mail"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={fieldErrors.email}
          />
          <Field
            label="Senha"
            name="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={fieldErrors.password}
            hint={mode === "register" ? "Mínimo de 8 caracteres." : undefined}
            maxLength={128}
          />

          <ShopButton type="submit" size="lg" disabled={submitting} className="mt-2 w-full">
            {submitting ? "Só um segundo…" : mode === "login" ? "Entrar" : "Criar conta"}
          </ShopButton>
        </form>

        {IS_DEV && mode === "login" && (
          <div className="border-2 border-dashed border-zinc-400 p-4 text-xs text-zinc-600">
            <p className="mb-2 uppercase tracking-widest">Contas de teste (só em dev)</p>
            <div className="flex flex-wrap gap-2">
              {[
                ["Cliente", "cliente@plasma.com"],
                ["Admin", "admin@plasma.com"],
              ].map(([label, testEmail]) => (
                <button
                  key={testEmail}
                  type="button"
                  onClick={() => {
                    setEmail(testEmail);
                    setPassword("senha123");
                  }}
                  className="border border-black bg-white px-3 py-1.5 text-black hover:bg-black hover:text-white"
                >
                  {label}: {testEmail}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
