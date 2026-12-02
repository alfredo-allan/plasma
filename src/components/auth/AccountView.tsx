"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Heart, LayoutDashboard, LogOut, MapPin, Package, ShieldCheck } from "lucide-react";
import { ApiError, updateProfile } from "@/lib/auth";
import { useAuth } from "@/lib/hooks/useAuth";
import { ShopButton } from "@/components/shop/ShopButton";
import { Field, FormAlert } from "./fields";
import { UserAvatar } from "./UserAvatar";

/**
 * Área do cliente (`/conta`): dados do perfil editáveis (`PATCH /me`),
 * atalhos e sair. Sem sessão -> manda pro login (depois de hidratar).
 */
export function AccountView() {
  const router = useRouter();
  const { user, token, isAuthenticated, isAdmin, isReady, updateUser, logout } = useAuth();

  const [form, setForm] = useState({ displayName: "", phone: "", city: "", state: "" });
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (isReady && !isAuthenticated) router.replace("/login?from=/conta");
  }, [isReady, isAuthenticated, router]);

  // preenche o formulário quando o usuário chega/atualiza
  useEffect(() => {
    if (!user) return;
    setForm({
      displayName: user.displayName,
      phone: user.phone ?? "",
      city: user.city ?? "",
      state: user.state ?? "",
    });
  }, [user]);

  if (!isReady || !user) {
    return <div className="h-96 animate-pulse border-2 border-black/10 bg-black/5" aria-busy="true" />;
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!token || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const fresh = await updateProfile(token, {
        displayName: form.displayName.trim(),
        phone: form.phone.trim() || null,
        city: form.city.trim() || null,
        state: form.state.trim().toUpperCase() || null,
      });
      updateUser(fresh);
      setFeedback({ tone: "success", text: "Dados salvos!" });
    } catch (err) {
      // 401 já virou "sessão expirada" no <AuthProvider/>
      let text = "Não deu pra salvar agora.";
      if (err instanceof ApiError) {
        text =
          err.code === "verification_required"
            ? // Flask: a 2ª edição de perfil no mesmo dia exige código por e-mail
              // (POST /me/verification-code) - a tela de código entra junto com o SMTP.
              "Por segurança, a segunda alteração do dia precisa de um código enviado pro seu e-mail. Essa confirmação chega em breve - por enquanto, tente de novo amanhã."
            : err.message;
      }
      setFeedback({ tone: "error", text });
    } finally {
      setSaving(false);
    }
  }

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr,2fr]">
      {/* Cartão do perfil */}
      <aside className="flex flex-col gap-6">
        <div className="flex flex-col items-center gap-4 border-2 border-black bg-brand-gray p-8 text-center shadow-[6px_6px_0_#000]">
          <UserAvatar user={user} className="size-24 text-4xl" />
          <div>
            <h1 className="font-sans uppercase leading-tight ~text-xl/3xl">{user.displayName}</h1>
            <p className="mt-1 break-all text-sm text-zinc-600">{user.email}</p>
          </div>
          <span className="border-2 border-black bg-black px-3 py-1 text-xs uppercase tracking-widest text-white">
            {isAdmin ? "Admin" : "Cliente"}
          </span>
        </div>

        <nav aria-label="Atalhos da conta" className="flex flex-col border-2 border-black bg-white">
          {isAdmin && (
            <Link href="/admin" prefetch={false} className="flex items-center gap-3 border-b-2 border-black px-5 py-4 hover:bg-brand-plasma hover:text-white">
              <LayoutDashboard className="size-5" /> Painel admin
            </Link>
          )}
          {[
            { icon: Package, label: "Meus pedidos", href: "/conta/pedidos" },
            { icon: ShieldCheck, label: "Autenticidade Plasma", href: "/conta/autenticidade" },
            { icon: Heart, label: "Favoritos", href: "/favoritos" },
            { icon: MapPin, label: "Endereços", href: "/conta/enderecos" },
          ].map(({ icon: Icon, label, href }) => (
            <Link
              key={label}
              href={href}
              className="flex items-center gap-3 border-b-2 border-black px-5 py-4 hover:bg-brand-plasma hover:text-white"
            >
              <Icon className="size-5" /> {label}
            </Link>
          ))}
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="flex items-center gap-3 px-5 py-4 text-left hover:bg-black hover:text-white"
          >
            <LogOut className="size-5" /> Sair
          </button>
        </nav>
      </aside>

      {/* Dados */}
      <section className="border-2 border-black bg-brand-gray p-6 shadow-[6px_6px_0_#000] sm:p-10">
        <h2 className="font-sans uppercase ~text-xl/2xl">Seus dados</h2>
        <p className="mt-1 text-sm text-zinc-600">Usamos isso pra agilizar entrega e contato.</p>

        <form onSubmit={onSave} className="mt-8 grid gap-5 sm:grid-cols-2">
          <Field label="Nome" value={form.displayName} onChange={set("displayName")} maxLength={120} required className="sm:col-span-2" />
          <Field label="Telefone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(11) 90000-0000" value={form.phone} onChange={set("phone")} maxLength={20} />
          <Field label="E-mail" value={user.email} disabled hint="Troca de e-mail chega junto com a confirmação por código." />
          <Field label="Cidade" autoComplete="address-level2" value={form.city} onChange={set("city")} maxLength={80} />
          <Field label="Estado (UF)" autoComplete="address-level1" placeholder="SP" value={form.state} onChange={set("state")} maxLength={2} />

          <div className="flex flex-col gap-4 sm:col-span-2">
            {feedback && <FormAlert tone={feedback.tone}>{feedback.text}</FormAlert>}
            <ShopButton type="submit" disabled={saving} className="w-full sm:w-auto sm:self-start">
              {saving ? "Salvando…" : "Salvar alterações"}
            </ShopButton>
          </div>
        </form>
      </section>
    </div>
  );
}
