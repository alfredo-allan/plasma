"use client";

import { useEffect, useMemo, useState } from "react";
import {
  isNoteCurrency,
  listAuthNoteTypes,
  NOTE_PRESETS,
  type AuthNoteType,
  type NoteCurrency,
} from "@/lib/backend/authNotes";

export interface AuthNoteTypeOption {
  key: string;
  label: string;
  short?: string;
  denomination: number;
  currency: NoteCurrency;
  portrait?: string | null;
  stamp?: string | null;
  description?: string | null;
}

export interface AuthNoteTypeOptionsState {
  options: AuthNoteTypeOption[];
  unsupportedCount: number;
  error: unknown;
}

function typeKey(denomination: number, currency: string) {
  return `${currency}:${denomination}`;
}

function normalizeDescription(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function descriptionIdentifiesPreset(description: string, preset: AuthNoteTypeOption) {
  const portrait = normalizeDescription(preset.portrait ?? "");
  return portrait.length > 0 && normalizeDescription(description).includes(portrait);
}

function mergeTypes(types: AuthNoteType[]) {
  const legacyOptions: AuthNoteTypeOption[] = NOTE_PRESETS.map((preset, index) => ({
    ...preset,
    key: `preset:${index}`,
  }));
  const catalogOptions: AuthNoteTypeOption[] = [];

  let unsupportedCount = 0;
  for (const type of types) {
    if (
      !Number.isInteger(type.denomination) ||
      type.denomination <= 0 ||
      type.denomination > 10_000_000 ||
      !isNoteCurrency(type.currency)
    ) {
      unsupportedCount += 1;
      continue;
    }

    const pairKey = typeKey(type.denomination, type.currency);
    const description = type.description ?? "";
    const matchingPreset = legacyOptions.findIndex(
      (preset) =>
        typeKey(preset.denomination, preset.currency) === pairKey &&
        descriptionIdentifiesPreset(description, preset),
    );
    if (matchingPreset >= 0) {
      legacyOptions[matchingPreset] = { ...legacyOptions[matchingPreset], description };
      continue;
    }

    const normalizedDescription = normalizeDescription(description);
    if (
      normalizedDescription &&
      catalogOptions.some(
        (option) =>
          typeKey(option.denomination, option.currency) === pairKey &&
          normalizeDescription(option.description ?? "") === normalizedDescription,
      )
    ) {
      continue;
    }

    catalogOptions.push({
      key: `catalog:${pairKey}:${catalogOptions.length}`,
      label: type.valueLabel,
      denomination: type.denomination,
      currency: type.currency,
      description,
    });
  }

  return { options: [...legacyOptions, ...catalogOptions], unsupportedCount };
}

export function useAuthNoteTypeOptions(token: string | null | undefined): AuthNoteTypeOptionsState {
  const [types, setTypes] = useState<AuthNoteType[]>([]);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    setTypes([]);
    setError(null);
    if (!token) return () => { active = false; };

    listAuthNoteTypes(token)
      .then((items) => {
        if (active) setTypes(items);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const merged = useMemo(() => mergeTypes(types), [types]);
  return { ...merged, error };
}
