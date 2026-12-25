import "server-only";

import { cookies } from "next/headers";

import { getAkademiProConfig, getAkademiProOrganizationId } from "@/lib/akademi-pro/config";
import { requireAdmin } from "@/lib/auth/admin";

// Site yönetim panelinin Akademi Pro bağlantısı.
//
// Yönetici, Akademi Pro'daki okul yöneticisi hesabıyla bağlanır; bütün istekler
// o hesabın kendi yetkisiyle (RLS + security definer fonksiyonlar) çalışır.
// Service role anahtarı kullanılmaz, Akademi Pro'da hiçbir şey değiştirilmez.
// E-posta ve şifre saklanmaz: yalnızca kısa ömürlü erişim anahtarı, tarayıcı
// kodunun okuyamadığı ve sadece /admin altında gönderilen bir cookie'de durur.

const COOKIE = "akademi_pro_admin";

export type AkademiProStudent = {
  id: string;
  fullName: string;
  ageGroup: string | null;
  parentName: string | null;
  hasValidPhone: boolean;
};

export type AkademiProParentAccount = {
  id: string;
  name: string;
  phone: string;
  lastLoginAt: string | null;
  studentNames: string[];
};

export type AkademiProResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: "disconnected" | "unavailable"; message: string };

type UnknownRecord = Record<string, unknown>;

const DISCONNECTED = {
  ok: false,
  reason: "disconnected",
  message: "Akademi Pro bağlantısının süresi doldu. Lütfen yeniden bağlanın.",
} as const;

const UNAVAILABLE = {
  ok: false,
  reason: "unavailable",
  message: "Akademi Pro'ya şu anda ulaşılamıyor. Lütfen biraz sonra tekrar deneyin.",
} as const;

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

async function call(path: string, token: string | null, body?: unknown) {
  const { supabaseUrl, anonKey } = getAkademiProConfig();
  const response = await fetch(`${supabaseUrl}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token ?? anonKey}`,
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const json: unknown = await response.json().catch(() => null);
  return { status: response.status, ok: response.ok, json };
}

export async function connectAkademiPro(email: string, password: string): Promise<string | null> {
  await requireAdmin();
  const organizationId = getAkademiProOrganizationId();
  if (!organizationId) return "Akademi Pro kurum bilgisi sitede tanımlı değil.";

  try {
    const login = await call("/auth/v1/token?grant_type=password", null, { email, password });
    const session = login.json as UnknownRecord | null;
    const token = text(session?.access_token);
    const userId = text((session?.user as UnknownRecord | undefined)?.id);
    if (!login.ok || !token || !userId) {
      return login.status >= 500 ? UNAVAILABLE.message : "E-posta veya şifre hatalı.";
    }

    const profile = await call(
      `/rest/v1/profiles?select=role,organization_id&id=eq.${encodeURIComponent(userId)}`,
      token,
    );
    const row = Array.isArray(profile.json) ? (profile.json[0] as UnknownRecord | undefined) : null;
    if (!profile.ok) return UNAVAILABLE.message;
    if (row?.role !== "school_admin" || row.organization_id !== organizationId) {
      return "Bu hesap Samandıra İdman Yurdu'nun Akademi Pro yönetici hesabı değil.";
    }

    const lifetime = typeof session?.expires_in === "number" ? session.expires_in : 3600;
    (await cookies()).set(COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/admin",
      maxAge: Math.max(60, Math.min(lifetime, 3600)),
    });
    return null;
  } catch (error) {
    console.error("Akademi Pro yönetici bağlantısı kurulamadı.", error);
    return UNAVAILABLE.message;
  }
}

export async function disconnectAkademiPro() {
  (await cookies()).set(COOKIE, "", { path: "/admin", maxAge: 0 });
}

export async function isAkademiProConnected() {
  return Boolean((await cookies()).get(COOKIE)?.value);
}

async function adminCall<T>(
  path: string,
  body: unknown,
  map: (json: unknown) => T | null,
): Promise<AkademiProResult<T>> {
  await requireAdmin();
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return DISCONNECTED;

  try {
    const response = await call(path, token, body);
    if (response.status === 401) return DISCONNECTED;
    const data = response.ok ? map(response.json) : null;
    if (data === null) {
      console.error("Akademi Pro yönetici isteği başarısız.", path.split("?")[0], response.status);
      return UNAVAILABLE;
    }
    return { ok: true, data };
  } catch (error) {
    console.error("Akademi Pro yönetici isteği hatası.", error);
    return UNAVAILABLE;
  }
}

const rows = (json: unknown) => (Array.isArray(json) ? (json as UnknownRecord[]) : null);

export async function listAkademiProStudents(): Promise<AkademiProResult<AkademiProStudent[]>> {
  const organizationId = getAkademiProOrganizationId();
  if (!organizationId) return UNAVAILABLE;

  return adminCall(
    "/rest/v1/students?select=id,full_name,age_group,parent_name,parent_phone" +
      `&organization_id=eq.${organizationId}&order=full_name.asc`,
    undefined,
    (json) =>
      rows(json)?.flatMap((row) => {
        const id = text(row.id);
        const fullName = text(row.full_name);
        if (!id || !fullName) return [];
        // Telefonun kendisi ekrana taşınmaz; yalnızca kayıt için yeterli mi bakılır.
        const digits = (text(row.parent_phone) ?? "").replace(/\D/g, "").slice(-10);
        return [
          {
            id,
            fullName,
            ageGroup: text(row.age_group),
            parentName: text(row.parent_name),
            hasValidPhone: /^5\d{9}$/.test(digits),
          },
        ];
      }) ?? null,
  );
}

export async function listAkademiProParents(): Promise<AkademiProResult<AkademiProParentAccount[]>> {
  return adminCall(
    "/rest/v1/rpc/admin_list_parent_accounts",
    {},
    (json) =>
      rows(json)?.flatMap((row) => {
        const id = text(row.id);
        if (!id) return [];
        return [
          {
            id,
            name: [text(row.first_name), text(row.last_name)].filter(Boolean).join(" ") || "Veli",
            phone: text(row.phone) ?? "",
            lastLoginAt: text(row.last_login_at),
            studentNames: Array.isArray(row.student_names)
              ? row.student_names.filter((name): name is string => typeof name === "string")
              : [],
          },
        ];
      }) ?? null,
  );
}

/** Geçici şifreyi döner; şifre yalnızca bu yanıtta bir kez görülebilir. */
export async function resetAkademiProParentPassword(id: string): Promise<AkademiProResult<string>> {
  return adminCall(
    "/rest/v1/rpc/admin_reset_parent_password",
    { p_parent_account_id: id },
    (json) => text(json),
  );
}
