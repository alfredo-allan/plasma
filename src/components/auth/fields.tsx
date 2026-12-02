"use client";

import clsx from "clsx";
import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

/**
 * Campo de formulário da marca: label em mono, caixa com borda preta e
 * sombra dura (mesma linguagem do checkbox dos filtros e dos botões).
 * Senha ganha o botão de mostrar/ocultar automaticamente.
 */
export function Field({ label, error, hint, type = "text", className, ...props }: FieldProps) {
  const id = useId();
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div className={clsx("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm text-zinc-700">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          className={clsx(
            "w-full border-2 bg-white px-4 py-3 text-base text-black shadow-[3px_3px_0_#000] outline-none transition-shadow placeholder:text-zinc-400",
            "focus:shadow-[3px_3px_0_#DD3726]",
            error ? "border-brand-plasma" : "border-black",
            isPassword && "pr-12",
          )}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Ocultar senha" : "Mostrar senha"}
            className="absolute inset-y-0 right-0 grid w-12 place-items-center text-zinc-500 hover:text-black"
          >
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-brand-plasma">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-zinc-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormAlert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "success" }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx(
        "border-2 border-black px-4 py-3 text-sm",
        tone === "error" ? "bg-brand-plasma text-white" : "bg-[#d9f99d] text-black",
      )}
    >
      {children}
    </div>
  );
}
