"use client";

import { useState, type FormEvent } from "react";
import { Field, FormAlert } from "@/components/auth/fields";
import { ShopButton } from "@/components/shop/ShopButton";
import type { SavedAddress } from "@/lib/backend/addresses";
import { formatCep, isCompleteCep, lookupAddressByCep } from "@/lib/backend/viaCep";

export type AddressInput = Omit<SavedAddress, "id">;

const EMPTY: AddressInput = {
  label: "Casa",
  cep: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
};

type Props = {
  initial?: Partial<AddressInput>;
  submitLabel: string;
  onSubmit: (address: AddressInput) => Promise<void>;
  onCancel?: () => void;
};

/**
 * Formulário de endereço. Ao completar o CEP, busca rua/bairro/cidade/UF no
 * ViaCEP (chamado direto do navegador - é uma API pública com CORS liberado)
 * e deixa tudo editável.
 */
export function AddressForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<AddressInput>({ ...EMPTY, ...initial });
  const [lookingUp, setLookingUp] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (key: keyof AddressInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    const cep = formatCep(e.target.value);
    setForm((f) => ({ ...f, cep }));
    if (!isCompleteCep(cep)) return;
    setLookingUp(true);
    const found = await lookupAddressByCep(cep);
    setLookingUp(false);
    if (found) {
      setForm((f) => ({
        ...f,
        street: found.street || f.street,
        neighborhood: found.neighborhood || f.neighborhood,
        city: found.city || f.city,
        state: found.state || f.state,
      }));
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isCompleteCep(form.cep)) return setError("Confira o CEP.");
    if (!form.street.trim() || !form.number.trim() || !form.neighborhood.trim() || !form.city.trim() || form.state.trim().length !== 2) {
      return setError("Preencha rua, número, bairro, cidade e UF.");
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        ...form,
        label: form.label.trim() || "Endereço",
        state: form.state.trim().toUpperCase(),
        complement: form.complement?.trim() || null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não deu pra salvar o endereço.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4 sm:grid-cols-6">
      <Field label="Apelido" value={form.label} onChange={set("label")} maxLength={40} placeholder="Casa, Trampo…" className="sm:col-span-3" />
      <Field
        label="CEP"
        value={form.cep}
        onChange={onCepChange}
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        hint={lookingUp ? "Buscando endereço…" : undefined}
        className="sm:col-span-3"
      />
      <Field label="Rua" value={form.street} onChange={set("street")} autoComplete="address-line1" className="sm:col-span-4" />
      <Field label="Número" value={form.number} onChange={set("number")} className="sm:col-span-2" />
      <Field label="Complemento" value={form.complement ?? ""} onChange={set("complement")} placeholder="Apto, bloco…" className="sm:col-span-3" />
      <Field label="Bairro" value={form.neighborhood} onChange={set("neighborhood")} className="sm:col-span-3" />
      <Field label="Cidade" value={form.city} onChange={set("city")} autoComplete="address-level2" className="sm:col-span-4" />
      <Field label="UF" value={form.state} onChange={set("state")} maxLength={2} autoComplete="address-level1" className="sm:col-span-2" />

      <div className="flex flex-col gap-3 sm:col-span-6">
        {error && <FormAlert>{error}</FormAlert>}
        <div className="flex flex-wrap gap-3">
          <ShopButton type="submit" disabled={saving}>
            {saving ? "Salvando…" : submitLabel}
          </ShopButton>
          {onCancel && (
            <ShopButton type="button" color="outline" onClick={onCancel}>
              Cancelar
            </ShopButton>
          )}
        </div>
      </div>
    </form>
  );
}
