"use client";

import { Minus, Plus } from "lucide-react";

type Props = {
  value: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
};

/** - 1 + com a borda preta da marca */
export function QuantityStepper({ value, max, onChange, label }: Props) {
  return (
    <div className="inline-flex items-center border-2 border-black bg-white" role="group" aria-label={`Quantidade de ${label}`}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        aria-label="Diminuir"
        className="grid size-9 place-items-center hover:bg-black hover:text-white"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-sm tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Aumentar"
        className="grid size-9 place-items-center hover:bg-black hover:text-white disabled:opacity-30 disabled:hover:bg-white disabled:hover:text-black"
      >
        <Plus className="size-4" />
      </button>
    </div>
  );
}
