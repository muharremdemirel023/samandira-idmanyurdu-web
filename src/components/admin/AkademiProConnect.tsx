"use client";

import { useActionState } from "react";

import {
  connectAkademiProAction,
  disconnectAkademiProAction,
  type ConnectState,
} from "@/app/admin/(protected)/akademi-pro/actions";
import { adminCard, adminInput, adminLabel, adminPrimary } from "@/components/admin/adminStyles";

const initialState: ConnectState = { error: null };

/** Akademi Pro okul yöneticisi hesabıyla bağlantı formu. */
export function AkademiProConnect({ message }: { message?: string }) {
  const [state, action, pending] = useActionState(connectAkademiProAction, initialState);

  return (
    <section className={adminCard}>
      <h2 className="text-lg font-bold text-white">Akademi Pro&apos;ya bağlanın</h2>
      <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
        {message ??
          "Öğrenci ve veli listesi Akademi Pro'dan okunur. Samandıra'nın Akademi Pro yönetici hesabıyla giriş yapın. Şifreniz kaydedilmez, bağlantı en fazla 1 saat açık kalır."}
      </p>
      <form action={action} className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label className={adminLabel} htmlFor="ap-email">
            E-posta
          </label>
          <input id="ap-email" name="email" type="email" required autoComplete="username" className={adminInput} />
        </div>
        <div className="space-y-2">
          <label className={adminLabel} htmlFor="ap-password">
            Şifre
          </label>
          <input
            id="ap-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={adminInput}
          />
        </div>
        {state.error ? (
          <p role="alert" className="text-sm font-semibold text-red-300 sm:col-span-2">
            {state.error}
          </p>
        ) : null}
        <div className="sm:col-span-2">
          <button type="submit" disabled={pending} className={adminPrimary}>
            {pending ? "Bağlanıyor..." : "Bağlan"}
          </button>
        </div>
      </form>
    </section>
  );
}

export function AkademiProDisconnect() {
  return (
    <form action={disconnectAkademiProAction} className="text-sm text-slate-400">
      Akademi Pro bağlantısı açık.{" "}
      <button type="submit" className="min-h-11 cursor-pointer font-semibold text-orange-300 hover:underline">
        Bağlantıyı kes
      </button>
    </form>
  );
}
