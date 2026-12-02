import clsx from "clsx";
import type { User } from "@/types/user";

type Props = {
  user: Pick<User, "displayName" | "avatarUrl"> | null;
  className?: string;
};

/**
 * Avatar da marca: foto (quando houver) ou a inicial em Bowlby sobre o
 * vermelho plasma, com borda preta - mesma linguagem dos botões.
 */
export function UserAvatar({ user, className }: Props) {
  const initial = user?.displayName?.trim().charAt(0).toUpperCase() || "?";

  return (
    <span
      className={clsx(
        "relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full border-2 border-black bg-brand-plasma font-sans leading-none text-white",
        className,
      )}
      aria-hidden
    >
      {user?.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL vem do backend, pode ser de outra origem
        <img src={user.avatarUrl} alt="" className="size-full object-cover" />
      ) : (
        <span className="translate-y-[0.06em]">{initial}</span>
      )}
    </span>
  );
}
