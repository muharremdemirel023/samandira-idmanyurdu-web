import { parentLogin } from "@/app/(site)/veli/actions";
import { VeliField, VeliSubmitButton } from "@/app/(site)/veli/VeliFormParts";

export function LoginForm() {
  return (
    <form action={parentLogin} className="space-y-5">
      <VeliField
        id="phone"
        label="Telefon numarası"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="05XX XXX XX XX"
      />
      <VeliField
        id="password"
        label="Şifre"
        type="password"
        autoComplete="current-password"
        placeholder="Şifreniz"
      />
      <VeliSubmitButton pendingText="Giriş Yapılıyor...">Giriş Yap</VeliSubmitButton>
    </form>
  );
}
