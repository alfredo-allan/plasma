"use client";

import { useContext } from "react";
import { AuthContext } from "@/context/AuthContext";

/** Estado e ações de autenticação. Precisa estar dentro do <AuthProvider/>. */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth precisa estar dentro de um <AuthProvider>");
  return context;
}
