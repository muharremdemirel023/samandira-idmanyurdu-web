"use client";

import { useActionState, useState } from "react";

import {
  resetParentPasswordAction,
  type ResetState,
} from "@/app/admin/(protected)/parent-accounts/actions";
import { adminCard, adminInput, adminSecondary } from "@/components/admin/adminStyles";
import type { AkademiProParentAccount } from "@/lib/akademi-pro/admin-session";
import { normalizeName } from "@/lib/performance-tests/names";

const initialState: ResetState = { password: null, error: null };

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return digits.length === 10
    ? `0${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`
    : phone;
}

function ParentRow({ parent }: { parent: AkademiProParentAccount }) {
  const [state, action, pending] = useActionState(
    resetParentPasswordAction.bind(null, parent.id),
    initialState,
  );

  return (
    <li className={adminCard}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-white">{parent.name}</p>
          <p className="mt-1 text-sm text-slate-300">{formatPhone(parent.phone)}</p>
          <p className="mt-1 text-sm text-slate-400">
            {parent.studentNames.join(", ") || "Bağlı öğrenci yok"}
          </p>
        </div>
        <form
          action={action}
          onSubmit={(event) => {
            if (!window.confirm(`${parent.name} için yeni geçici şifre oluşturulsun mu? Eski şifresi çalışmaz.`)) {
              event.preventDefault();
            }
          }}
        >
          <button type="submit" disabled={pending} className={adminSecondary}>
            {pending ? "Sıfırlanıyor..." : "Şifre Sıfırla"}
          </button>
        </form>
      </div>

      {state.error ? (
        <p role="alert" className="mt-4 text-sm font-semibold text-red-300">
          {state.error}
        </p>
      ) : null}
      {state.password ? (
        <div role="status" className="mt-4 rounded-xl border border-orange-400/40 bg-orange-500/10 p-4">
          <p className="text-sm text-slate-200">Geçici şifre (bir daha gösterilmez):</p>
          <p className="mt-1 select-all font-mono text-2xl font-bold tracking-wider text-white">
            {state.password}
          </p>
          <p className="mt-2 text-sm text-slate-300">
            Veliye iletin. Girişten sonra kendi şifresini belirleyecek.
          </p>
        </div>
      ) : null}
    </li>
  );
}

export function ParentAccountsList({ parents }: { parents: AkademiProParentAccount[] }) {
  const [query, setQuery] = useState("");
  const needle = normalizeName(query);
  const digits = query.replace(/\D/g, "").replace(/^0/, "");
  const visible = parents.filter(
    (parent) =>
      !query.trim() ||
      (needle && normalizeName([parent.name, ...parent.studentNames].join(" ")).includes(needle)) ||
      (digits.length >= 3 && parent.phone.replace(/\D/g, "").includes(digits)),
  );

  return (
    <div className="space-y-4">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        aria-label="Veli ara"
        placeholder="Veli, öğrenci ya da telefon ara"
        className={adminInput}
      />
      <ul className="space-y-3">
        {visible.map((parent) => (
          <ParentRow key={parent.id} parent={parent} />
        ))}
      </ul>
      {visible.length === 0 ? <p className="text-sm text-slate-400">Eşleşen veli yok.</p> : null}
    </div>
  );
}
