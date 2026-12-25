"use server";

import { redirect } from "next/navigation";

import type { VeliFormState } from "@/app/(site)/veli/form-state";
import {
  completeParentPasswordReset,
  loginParentWithAkademiPro,
  normalizeParentPhone,
  registerParentWithAkademiPro,
  type ParentAuthSuccess,
} from "@/lib/akademi-pro/parent-auth";
import {
  clearParentSession,
  getParentSessionMeta,
  requireParentSession,
  setParentSession,
} from "@/lib/auth/parent-session";

async function startSession(result: ParentAuthSuccess) {
  await setParentSession(
    result.accessToken,
    { parentName: result.parentName, phone: result.phone },
    result.expiresAt,
  );
}

/** Akademi Pro'nun yeni şifre kuralıyla aynıdır. */
function passwordProblem(password: string, repeat: string): string | null {
  if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Şifre en az 8 karakter olmalı, en az bir harf ve bir rakam içermelidir.";
  }
  return password === repeat ? null : "Yazdığınız iki şifre aynı değil.";
}

export async function parentLogin(formData: FormData) {
  const phone = String(formData.get("phone") || "").trim();
  const password = String(formData.get("password") || "");

  if (!phone || !password) {
    redirect("/veli/login?error=credentials");
  }

  const result = await loginParentWithAkademiPro(phone, password);

  if (!result.ok) {
    redirect(`/veli/login?error=${result.reason}`);
  }

  await startSession(result);
  redirect(result.passwordResetRequired ? "/veli/yeni-sifre" : "/veli/dashboard");
}

export async function parentRegister(
  _state: VeliFormState,
  formData: FormData,
): Promise<VeliFormState> {
  const firstName = String(formData.get("first_name") || "").trim();
  const lastName = String(formData.get("last_name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const password = String(formData.get("password") || "");
  const values = { firstName, lastName, phone };

  if (!firstName || !lastName) {
    return { error: "Adınızı ve soyadınızı yazın.", values };
  }
  if (!/^\+905\d{9}$/.test(normalizeParentPhone(phone))) {
    return { error: "Cep telefonunuzu 05XX XXX XX XX biçiminde eksiksiz yazın.", values };
  }
  const problem = passwordProblem(password, String(formData.get("password_repeat") || ""));
  if (problem) return { error: problem, values };

  const result = await registerParentWithAkademiPro({ firstName, lastName, phone, password });
  if (!result.ok) return { error: result.message, values };

  await startSession(result);
  redirect("/veli/dashboard");
}

export async function parentSetNewPassword(
  _state: VeliFormState,
  formData: FormData,
): Promise<VeliFormState> {
  const { accessToken } = await requireParentSession();
  const password = String(formData.get("password") || "");
  const problem = passwordProblem(password, String(formData.get("password_repeat") || ""));
  if (problem) return { error: problem };

  const meta = await getParentSessionMeta();
  const result = await completeParentPasswordReset(accessToken, password, meta?.phone ?? null);
  if (!result.ok) {
    if (result.reason === "session") {
      await clearParentSession();
      redirect("/veli/login?error=unauthorized");
    }
    return { error: result.message };
  }

  await startSession(result);
  redirect("/veli/dashboard");
}

export async function parentLogout() {
  await clearParentSession();
  redirect("/veli/login");
}
