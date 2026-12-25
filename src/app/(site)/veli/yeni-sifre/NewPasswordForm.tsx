"use client";

import { useActionState } from "react";

import { parentSetNewPassword } from "@/app/(site)/veli/actions";
import { initialVeliFormState } from "@/app/(site)/veli/form-state";
import { VeliField, VeliFormError, VeliSubmitButton } from "@/app/(site)/veli/VeliFormParts";

export function NewPasswordForm() {
  const [state, action] = useActionState(parentSetNewPassword, initialVeliFormState);

  return (
    <form action={action} className="space-y-5">
      <VeliFormError message={state.error} />
      <VeliField
        id="password"
        label="Yeni şifre"
        type="password"
        autoComplete="new-password"
        minLength={8}
        hint="En az 8 karakter, içinde harf ve rakam olsun."
      />
      <VeliField
        id="password_repeat"
        label="Yeni şifre (tekrar)"
        type="password"
        autoComplete="new-password"
        minLength={8}
      />
      <VeliSubmitButton pendingText="Kaydediliyor...">Şifremi Kaydet</VeliSubmitButton>
    </form>
  );
}
