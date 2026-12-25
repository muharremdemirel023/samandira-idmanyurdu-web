"use client";

import Link from "next/link";
import { useActionState } from "react";

import { parentRegister } from "@/app/(site)/veli/actions";
import { initialVeliFormState } from "@/app/(site)/veli/form-state";
import { VeliField, VeliFormError, VeliSubmitButton } from "@/app/(site)/veli/VeliFormParts";

export function RegisterForm() {
  const [state, action] = useActionState(parentRegister, initialVeliFormState);

  return (
    <form action={action} className="space-y-5">
      <VeliFormError message={state.error} />

      <div className="grid gap-5 sm:grid-cols-2">
        <VeliField
          id="first_name"
          label="Adınız"
          autoComplete="given-name"
          defaultValue={state.values?.firstName}
        />
        <VeliField
          id="last_name"
          label="Soyadınız"
          autoComplete="family-name"
          defaultValue={state.values?.lastName}
        />
      </div>
      <VeliField
        id="phone"
        label="Cep telefonunuz"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        placeholder="05XX XXX XX XX"
        hint="Akademiye verdiğiniz numara olmalı."
        defaultValue={state.values?.phone}
      />
      <VeliField
        id="password"
        label="Şifre belirleyin"
        type="password"
        autoComplete="new-password"
        minLength={8}
        hint="En az 8 karakter, içinde harf ve rakam olsun."
      />
      <VeliField
        id="password_repeat"
        label="Şifre (tekrar)"
        type="password"
        autoComplete="new-password"
        minLength={8}
      />

      <VeliSubmitButton pendingText="Kaydınız yapılıyor...">Kayıt Ol</VeliSubmitButton>

      <p className="text-center text-xs leading-relaxed text-text-muted">
        Bilgilerinizin nasıl işlendiğini{" "}
        <Link
          href="/kvkk-aydinlatma-metni"
          target="_blank"
          className="font-semibold text-maroon underline underline-offset-2"
        >
          KVKK Aydınlatma Metni
        </Link>
        &apos;nde okuyabilirsiniz.
      </p>
    </form>
  );
}
