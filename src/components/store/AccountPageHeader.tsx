import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function AccountPageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-2">
      <Link href="/conta" className="flex items-center gap-1.5 self-start text-sm text-zinc-600 hover:text-brand-plasma">
        <ArrowLeft className="size-4" /> Minha conta
      </Link>
      <h1 className="font-sans uppercase leading-none ~text-2xl/4xl">{title}</h1>
      {subtitle && <p className="text-sm text-zinc-600">{subtitle}</p>}
    </div>
  );
}
