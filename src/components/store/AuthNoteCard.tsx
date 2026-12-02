import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { resolveMediaUrl } from "@/lib/apiClient";
import type { CustomerAuthNote } from "@/lib/backend/authNotes";

/** A cédula de autenticidade que veio com a peça (pedido / Minha conta) */
export function AuthNoteCard({ note, showOrder = true }: { note: CustomerAuthNote; showOrder?: boolean }) {
  return (
    <div className="flex flex-col gap-3 border-2 border-black bg-[#f3ede2] p-4 shadow-[4px_4px_0_0_#DD3726] sm:flex-row sm:items-center">
      {note.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto da cédula do próprio cliente
        <img src={resolveMediaUrl(note.photoUrl) ?? note.photoUrl} alt={`Cédula ${note.serial}`} className="h-24 w-full border border-black/20 object-cover sm:w-48" />
      ) : (
        <div className="flex h-24 w-full items-center justify-center border border-dashed border-black/30 sm:w-48">
          <ShieldCheck className="size-8 text-brand-plasma" />
        </div>
      )}
      <div className="flex flex-col gap-1 text-sm">
        <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Nota de autenticidade Plasma</p>
        <p className="font-mono text-xl font-bold tracking-widest">{note.serial}</p>
        <p>
          {note.valueLabel}
          {note.portrait && ` · ${note.portrait}`}
          {note.stamp && ` · carimbo "${note.stamp}"`}
        </p>
        {note.item && (
          <p className="text-xs text-zinc-600">
            Acompanha: <strong>{note.item.title}</strong> {[note.item.color, note.item.size].filter(Boolean).join(" · ")}
            {showOrder && note.orderId && (
              <>
                {" "}· pedido{" "}
                <Link href={`/pedido/${note.orderId}`} className="underline">
                  {note.orderId}
                </Link>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
