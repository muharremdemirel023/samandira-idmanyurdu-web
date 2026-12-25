"use server";

import { revalidatePath } from "next/cache";

import { connectAkademiPro, disconnectAkademiPro } from "@/lib/akademi-pro/admin-session";
import { requireAdmin } from "@/lib/auth/admin";

export type ConnectState = { error: string | null };

export async function connectAkademiProAction(
  _state: ConnectState,
  formData: FormData,
): Promise<ConnectState> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) return { error: "E-posta ve şifreyi yazın." };

  const error = await connectAkademiPro(email, password);
  if (!error) revalidatePath("/admin", "layout");
  return { error };
}

export async function disconnectAkademiProAction() {
  await requireAdmin();
  await disconnectAkademiPro();
  revalidatePath("/admin", "layout");
}
