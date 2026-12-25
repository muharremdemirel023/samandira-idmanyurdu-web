import type { Metadata } from "next";

import { parentLogout } from "@/app/(site)/veli/actions";
import { VeliAuthShell } from "@/app/(site)/veli/VeliAuthShell";
import { NewPasswordForm } from "@/app/(site)/veli/yeni-sifre/NewPasswordForm";
import { requireParentSession } from "@/lib/auth/parent-session";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Yeni Şifre | Samandıra İY Akademi",
  description: "Veli paneli için yeni şifrenizi belirleyin.",
  path: "/veli/yeni-sifre",
  noIndex: true,
});

export default async function VeliNewPasswordPage() {
  await requireParentSession();

  return (
    <VeliAuthShell
      title="Yeni Şifrenizi Belirleyin"
      lead="Akademinin verdiği geçici şifreyle giriş yaptınız. Şimdi yalnızca sizin bileceğiniz bir şifre belirleyin."
    >
      <NewPasswordForm />
      <form action={parentLogout} className="mt-6 border-t border-border-subtle pt-5 text-center">
        <button
          type="submit"
          className="cursor-pointer text-sm font-semibold text-maroon underline-offset-2 hover:underline"
        >
          Vazgeç ve çıkış yap
        </button>
      </form>
    </VeliAuthShell>
  );
}
