"use client";

import clsx from "clsx";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Loader2, RotateCcw, X } from "lucide-react";
import { ApiError } from "@/lib/apiClient";

/**
 * Janela de progresso do painel. Qualquer ação que fala com o backend
 * (salvar, enviar foto, apagar) roda dentro de `task.run(...)` e o admin
 * VÊ o que está acontecendo:
 *
 * - passos ("Enviando foto 2 de 3", "Salvando produto", "Atualizando a vitrine");
 * - barra com % de verdade no envio de foto; barra "andando" nos passos
 *   sem porcentagem (o servidor não diz quanto falta);
 * - aviso se o servidor demorar;
 * - erro com a mensagem real do backend + "Tentar de novo";
 * - sucesso com check, fechando sozinho.
 *
 * Uso:
 *   const task = useAdminTask();
 *   await task.run("Salvando categoria", async (t) => {
 *     t.step("Enviando foto");
 *     await uploadX(file, t.progress);   // 0..1
 *     t.step("Salvando");
 *     await save();
 *   }, { success: "Categoria salva." });
 */

export interface TaskControls {
  /** Começa um passo novo (o anterior vira ✓). `determinate` = vai ter % */
  step: (label: string, opts?: { determinate?: boolean }) => void;
  /** Progresso do passo atual (0..1) - passe direto como `onProgress` */
  progress: (fraction: number) => void;
  /** Quantos passos a ação vai ter (pra % geral subir certinho de 0 a 100) */
  plan: (totalSteps: number) => void;
}

type Phase = "running" | "success" | "error";
interface StepState {
  label: string;
  done: boolean;
  determinate: boolean;
  fraction: number;
}
interface TaskState {
  title: string;
  phase: Phase;
  steps: StepState[];
  successText: string;
  error: { message: string; hint: string | null } | null;
  startedStepAt: number;
  plannedSteps: number;
}

interface RunOptions {
  success?: string;
  /** Fecha sozinho depois do sucesso (ms). 0 = espera o clique. */
  autoCloseMs?: number;
}

interface AdminTaskApi {
  run: <T>(title: string, fn: (t: TaskControls) => Promise<T>, opts?: RunOptions) => Promise<T | undefined>;
  busy: boolean;
}

const AdminTaskContext = createContext<AdminTaskApi | null>(null);

export function useAdminTask(): AdminTaskApi {
  const ctx = useContext(AdminTaskContext);
  if (!ctx) throw new Error("useAdminTask precisa do <AdminTaskProvider> (AdminView)");
  return ctx;
}

/** Mensagem amigável + dica do que fazer, a partir do erro real */
function explain(err: unknown): { message: string; hint: string | null } {
  if (err instanceof ApiError) {
    if (err.code === "network_error" || err.code === "backend_unreachable" || err.status === 0)
      return { message: err.message, hint: "O backend (plasma-api) está rodando? Confira o terminal do Flask e a conexão." };
    if (err.status === 401) return { message: "Sua sessão expirou.", hint: "Entre de novo no painel e repita a ação." };
    if (err.status === 403) return { message: "Sem permissão pra essa ação.", hint: "Entre com uma conta de admin." };
    if (err.status === 413 || err.code === "invalid_image") return { message: err.message, hint: "Use JPG, PNG ou WebP de até 6 MB e pelo menos 200 px." };
    if (err.status >= 500) return { message: "O servidor teve um erro interno.", hint: `${err.message} - veja o terminal do Flask pra detalhes.` };
    const detail = err.details ? Object.entries(err.details)[0] : null;
    return { message: detail ? `${detail[0]}: ${detail[1][0]}` : err.message, hint: null };
  }
  return { message: err instanceof Error ? err.message : "Algo deu errado.", hint: null };
}

export function AdminTaskProvider({ children }: { children: ReactNode }) {
  const [task, setTask] = useState<TaskState | null>(null);
  const retryRef = useRef<(() => void) | null>(null);
  const closeTimer = useRef<number | null>(null);

  const close = useCallback(() => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    setTask(null);
    retryRef.current = null;
  }, []);

  const run = useCallback<AdminTaskApi["run"]>(
    async (title, fn, opts = {}) => {
      if (closeTimer.current) window.clearTimeout(closeTimer.current);
      const controls: TaskControls = {
        plan: (totalSteps) => setTask((t) => (t ? { ...t, plannedSteps: Math.max(1, totalSteps) } : t)),
        step: (label, o) =>
          setTask((t) =>
            t
              ? {
                  ...t,
                  startedStepAt: Date.now(),
                  steps: [...t.steps.map((s) => ({ ...s, done: true, fraction: 1 })), { label, done: false, determinate: !!o?.determinate, fraction: 0 }],
                }
              : t,
          ),
        progress: (fraction) =>
          setTask((t) => {
            if (!t || t.steps.length === 0) return t;
            const steps = [...t.steps];
            const last = steps[steps.length - 1];
            steps[steps.length - 1] = { ...last, determinate: true, fraction: Math.max(last.fraction, Math.min(1, fraction)) };
            return { ...t, steps };
          }),
      };

      setTask({ title, phase: "running", steps: [], successText: opts.success ?? "Pronto!", error: null, startedStepAt: Date.now(), plannedSteps: 0 });
      try {
        const result = await fn(controls);
        setTask((t) => (t ? { ...t, phase: "success", steps: t.steps.map((s) => ({ ...s, done: true, fraction: 1 })) } : t));
        const ms = opts.autoCloseMs ?? 1400;
        if (ms > 0) closeTimer.current = window.setTimeout(close, ms);
        return result;
      } catch (err) {
        retryRef.current = () => void run(title, fn, opts);
        setTask((t) => (t ? { ...t, phase: "error", error: explain(err) } : t));
        console.error(err);
        return undefined;
      }
    },
    [close],
  );

  return (
    <AdminTaskContext.Provider value={{ run, busy: task?.phase === "running" }}>
      {children}
      {task && <TaskModal task={task} onClose={close} onRetry={() => retryRef.current?.()} />}
    </AdminTaskContext.Provider>
  );
}

function TaskModal({ task, onClose, onRetry }: { task: TaskState; onClose: () => void; onRetry: () => void }) {
  const [now, setNow] = useState(Date.now());
  const dialogRef = useRef<HTMLDivElement>(null);
  const running = task.phase === "running";
  const current = task.steps[task.steps.length - 1];
  const slow = running && now - task.startedStepAt > 8000;
  const verySlow = running && now - task.startedStepAt > 25000;

  // porcentagem geral: passos concluídos + fração do atual
  const total = Math.max(1, task.plannedSteps, task.steps.length);
  const doneCount = task.steps.filter((s) => s.done).length;
  const overall = task.phase === "success" ? 1 : current ? (doneCount + (current.determinate ? current.fraction : 0)) / total : 0;
  const pct = Math.round(overall * 100);
  const uploadingFinished = running && current?.determinate && current.fraction >= 1;

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  useEffect(() => {
    dialogRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !running) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" onClick={() => !running && onClose()} aria-hidden />
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-task-title"
        aria-busy={running}
        className="relative z-10 w-full border-4 border-black bg-white shadow-[0_-6px_0_#DD3726] outline-none sm:max-w-md sm:shadow-[10px_10px_0_#DD3726]"
      >
        {/* topo escuro com textura, igual ao header do painel */}
        <div className="flex items-center gap-3 border-b-4 border-black bg-[#1c1b1a] bg-texture px-5 py-4 text-white bg-blend-multiply">
          <span
            className={clsx(
              "flex size-9 shrink-0 items-center justify-center border-2",
              running && "border-white/60",
              task.phase === "success" && "border-emerald-400 bg-emerald-500",
              task.phase === "error" && "border-brand-plasma bg-brand-plasma",
            )}
            aria-hidden
          >
            {running && <Loader2 className="size-5 animate-spin" />}
            {task.phase === "success" && <Check className="size-5" />}
            {task.phase === "error" && <AlertTriangle className="size-5" />}
          </span>
          <h2 id="admin-task-title" className="min-w-0 flex-1 truncate font-sans uppercase ~text-base/lg">
            {task.title}
          </h2>
          {!running && (
            <button type="button" onClick={onClose} aria-label="Fechar" className="p-1 hover:text-brand-plasma">
              <X className="size-5" />
            </button>
          )}
        </div>

        <div className="flex flex-col gap-4 p-5" aria-live="polite">
          {/* barra principal */}
          <div>
            <div className="mb-1.5 flex items-end justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-bold">
                {task.phase === "success" ? task.successText : task.phase === "error" ? "Parou no meio do caminho" : uploadingFinished ? "Processando no servidor…" : current?.label ?? "Começando…"}
              </span>
              <span className="font-sans tabular-nums ~text-lg/xl">{task.phase === "error" ? "—" : `${pct}%`}</span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={task.phase === "error" ? undefined : pct}
              aria-label="Progresso"
              className="relative h-4 overflow-hidden border-2 border-black bg-brand-gray"
            >
              <div
                className={clsx(
                  "absolute inset-y-0 left-0 transition-[width] duration-300 ease-out",
                  task.phase === "error" ? "bg-brand-plasma/40" : task.phase === "success" ? "bg-emerald-500" : "bg-brand-plasma",
                )}
                style={{ width: `${task.phase === "error" ? overall * 100 : pct}%` }}
              />
              {/* passo sem % (ou servidor processando): faixa listrada andando */}
              {running && (!current?.determinate || uploadingFinished) && (
                <div className="admin-task-stripes absolute inset-0 opacity-60" style={{ left: `${pct}%` }} aria-hidden />
              )}
            </div>
          </div>

          {/* passos */}
          {task.steps.length > 0 && (
            <ol className="flex flex-col gap-1.5 text-sm">
              {task.steps.map((s, i) => {
                const isCurrent = i === task.steps.length - 1 && running;
                const failed = i === task.steps.length - 1 && task.phase === "error";
                return (
                  <li key={i} className={clsx("flex items-center gap-2", !s.done && !isCurrent && !failed && "text-zinc-400")}>
                    <span
                      className={clsx(
                        "flex size-5 shrink-0 items-center justify-center border-2 text-[10px] font-bold",
                        failed ? "border-brand-plasma bg-brand-plasma text-white" : s.done || task.phase === "success" ? "border-black bg-black text-white" : "border-black",
                      )}
                      aria-hidden
                    >
                      {failed ? "!" : s.done || task.phase === "success" ? <Check className="size-3" /> : isCurrent ? <Loader2 className="size-3 animate-spin" /> : i + 1}
                    </span>
                    <span className={clsx("min-w-0 flex-1 truncate", isCurrent && "font-bold")}>{s.label}</span>
                    {isCurrent && s.determinate && <span className="tabular-nums text-xs text-zinc-500">{Math.round(s.fraction * 100)}%</span>}
                  </li>
                );
              })}
            </ol>
          )}

          {slow && (
            <p className="border-2 border-dashed border-black/30 bg-brand-gray p-3 text-xs text-zinc-700">
              {verySlow
                ? "Está demorando mais que o normal. Se não andar, confira se o plasma-api está rodando - nada é perdido, dá pra tentar de novo."
                : "O servidor está demorando um pouco… ainda esperando a resposta."}
            </p>
          )}

          {task.phase === "error" && task.error && (
            <div className="flex flex-col gap-1 border-2 border-brand-plasma bg-brand-plasma/10 p-3 text-sm" role="alert">
              <strong>{task.error.message}</strong>
              {task.error.hint && <span className="text-xs text-zinc-700">{task.error.hint}</span>}
            </div>
          )}

          {!running && (
            <div className="flex flex-wrap justify-end gap-2">
              {task.phase === "error" && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-1.5 border-2 border-black bg-brand-plasma px-4 py-2 text-sm font-bold text-white hover:bg-black"
                >
                  <RotateCcw className="size-4" /> Tentar de novo
                </button>
              )}
              <button type="button" onClick={onClose} className="border-2 border-black bg-white px-4 py-2 text-sm font-bold hover:bg-black hover:text-white">
                {task.phase === "success" ? "OK" : "Fechar"}
              </button>
            </div>
          )}
        </div>
      </div>
      <style>{`
        .admin-task-stripes { background-image: repeating-linear-gradient(-45deg, #DD3726 0 10px, transparent 10px 20px); background-size: 28px 28px; animation: admin-task-stripes 0.8s linear infinite; }
        @keyframes admin-task-stripes { to { background-position: 28px 0; } }
        @media (prefers-reduced-motion: reduce) { .admin-task-stripes { animation: none; } }
      `}</style>
    </div>
  );
}
