"use client";

import { useEffect, useState } from "react";
import { MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { useRequireAuth } from "@/lib/hooks/useRequireAuth";
import { getSavedAddresses, removeAddress, saveAddress, updateAddress, type SavedAddress } from "@/lib/backend/addresses";
import { FormAlert } from "@/components/auth/fields";
import { AccountPageHeader } from "./AccountPageHeader";
import { AddressForm } from "./AddressForm";
import { BackendRequired, isBackendMissing } from "./BackendRequired";

/** `/conta/enderecos` - CRUD em `/api/v1/me/addresses` */
export function AccountAddressesView() {
  const { token } = useRequireAuth("/conta/enderecos");
  const [addresses, setAddresses] = useState<SavedAddress[] | null>(null);
  const [error, setError] = useState<"missing" | "other" | null>(null);
  const [editing, setEditing] = useState<string | "new" | null>(null);

  useEffect(() => {
    if (!token) return;
    getSavedAddresses(token)
      .then(setAddresses)
      .catch((err) => setError(isBackendMissing(err) ? "missing" : "other"));
  }, [token]);

  if (error === "missing") {
    return (
      <div>
        <AccountPageHeader title="Meus endereços" />
        <BackendRequired feature="Endereços salvos" />
      </div>
    );
  }

  async function handleRemove(id: string) {
    if (!token || !window.confirm("Remover este endereço?")) return;
    await removeAddress(token, id);
    setAddresses((list) => list?.filter((a) => a.id !== id) ?? null);
  }

  return (
    <div>
      <AccountPageHeader title="Meus endereços" subtitle="Usados no checkout - escolha um na hora de comprar." />
      {error && <FormAlert>Não deu pra carregar seus endereços agora.</FormAlert>}
      {addresses === null && !error ? (
        <div className="h-48 animate-pulse bg-black/5" aria-busy="true" />
      ) : (
        <div className="flex flex-col gap-4">
          {addresses?.map((a) =>
            editing === a.id ? (
              <div key={a.id} className="border-2 border-black bg-white p-5">
                <AddressForm
                  initial={a}
                  submitLabel="Salvar alterações"
                  onCancel={() => setEditing(null)}
                  onSubmit={async (input) => {
                    if (!token) return;
                    const saved = await updateAddress(token, a.id, input);
                    setAddresses((list) => list?.map((x) => (x.id === a.id ? saved : x)) ?? null);
                    setEditing(null);
                  }}
                />
              </div>
            ) : (
              <div key={a.id} className="flex items-start gap-4 border-2 border-black bg-white p-5">
                <MapPin className="mt-0.5 size-5 shrink-0 text-brand-plasma" />
                <p className="flex-1 text-sm">
                  <strong className="block">{a.label}</strong>
                  {a.street}, {a.number}
                  {a.complement ? ` - ${a.complement}` : ""} · {a.neighborhood}
                  <br />
                  {a.city}/{a.state} · CEP {a.cep}
                </p>
                <button type="button" onClick={() => setEditing(a.id)} aria-label={`Editar ${a.label}`} className="text-zinc-500 hover:text-black">
                  <Pencil className="size-5" />
                </button>
                <button type="button" onClick={() => handleRemove(a.id)} aria-label={`Remover ${a.label}`} className="text-zinc-500 hover:text-brand-plasma">
                  <Trash2 className="size-5" />
                </button>
              </div>
            ),
          )}

          {editing === "new" ? (
            <div className="border-2 border-black bg-white p-5">
              <AddressForm
                submitLabel="Salvar endereço"
                onCancel={() => setEditing(null)}
                onSubmit={async (input) => {
                  if (!token) return;
                  const saved = await saveAddress(token, input);
                  setAddresses((list) => [...(list ?? []), saved]);
                  setEditing(null);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="flex items-center justify-center gap-2 border-2 border-dashed border-black/40 p-5 text-sm hover:border-black hover:bg-white"
            >
              <Plus className="size-4" /> Adicionar endereço
            </button>
          )}
        </div>
      )}
    </div>
  );
}
