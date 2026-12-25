import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { RegisterForm } from "@/app/(site)/veli/kayit/RegisterForm";
import { VeliAuthShell } from "@/app/(site)/veli/VeliAuthShell";
import { hasParentSession } from "@/lib/auth/parent-session";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Veli Kaydı | Samandıra İY Akademi",
  description:
    "Samandıra İdman Yurdu Akademi veli paneline kaydolun; çocuğunuzun devamını, gelişimini ve test sonuçlarını takip edin.",
  path: "/veli/kayit",
});

export default async function VeliRegisterPage() {
  if (await hasParentSession()) {
    redirect("/veli/dashboard");
  }

  return (
    <VeliAuthShell
      title="Veli Kaydı"
      lead="Bilgilerinizi akademiye verdiğiniz şekilde yazın. Çocuğunuz hesabınıza kendiliğinden bağlanır."
    >
      <RegisterForm />
      <p className="mt-6 border-t border-border-subtle pt-5 text-center text-sm text-text-muted">
        Zaten hesabınız var mı?{" "}
        <Link
          href="/veli/login"
          className="font-semibold text-maroon underline-offset-2 hover:underline"
        >
          Giriş yapın
        </Link>
      </p>
    </VeliAuthShell>
  );
}
