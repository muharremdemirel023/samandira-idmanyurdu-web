"use server";

import { resetAkademiProParentPassword } from "@/lib/akademi-pro/admin-session";

export type ResetState = { password: string | null; error: string | null };

export async function resetParentPasswordAction(
  parentId: string,
  _state: ResetState,
): Promise<ResetState> {
  void _state;
  if (!/^[0-9a-f-]{36}$/i.test(parentId)) return { password: null, error: "Geçersiz veli hesabı." };
  const result = await resetAkademiProParentPassword(parentId);
  return result.ok
    ? { password: result.data, error: null }
    : { password: null, error: result.message };
}
