import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { LoginForm } from "@/app/(site)/veli/login/LoginForm";
import { VeliAuthShell } from "@/app/(site)/veli/VeliAuthShell";
import { hasParentSession } from "@/lib/auth/parent-session";
import { createPageMetadata } from "@/lib/seo";

export const metadata: Metadata = createPageMetadata({
  title: "Veli Girişi | Samandıra İY Akademi",
  description:
    "Samandıra İdman Yurdu Akademi veli paneline telefon numarası ve şifrenizle güvenli giriş yapın.",
  path: "/veli/login",
});

const errorMessages: Record<string, string> = {
  credentials: "Telefon numarası veya şifre hatalı.",
  unauthorized: "Bu sayfayı görüntülemek için giriş yapmalısınız.",
  rejected: "Telefon numarası veya şifre hatalı.",
  unavailable: "Giriş servisine şu an ulaşılamıyor. Lütfen daha sonra tekrar deneyin.",
  misconfigured: "Veli girişi henüz yapılandırılmamış. Lütfen akademi ile iletişime geçin.",
};

export default async function VeliLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await hasParentSession()) {
    redirect("/veli/dashboard");
  }

  const { error } = await searchParams;

  return (
    <VeliAuthShell
      title="Veli Girişi"
      lead="Kayıt olurken kullandığınız telefon numarası ve şifreyle giriş yapın."
    >
      {error && errorMessages[error] ? (
        <p
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {errorMessages[error]}
        </p>
      ) : null}

      <LoginForm />

      <div className="mt-6 space-y-4 border-t border-border-subtle pt-5 text-center text-sm text-text-muted">
        <p>İlk kez mi giriyorsunuz?</p>
        <Link
          href="/veli/kayit"
          className="inline-flex min-h-[2.75rem] w-full items-center justify-center rounded-full border border-maroon px-6 py-3 text-sm font-bold text-maroon transition hover:bg-maroon hover:text-white"
        >
          Veli Kaydı Oluştur
        </Link>
        <p>
          Şifrenizi mi unuttunuz?{" "}
          <Link
            href="/iletisim"
            className="font-semibold text-maroon underline-offset-2 hover:underline"
          >
            Akademi ile iletişime geçin
          </Link>
        </p>
      </div>
    </VeliAuthShell>
  );
}
