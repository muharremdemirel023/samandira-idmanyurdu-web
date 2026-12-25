import type { ReactNode } from "react";

import { Container } from "@/components/ui/Container";

/** Veli giriş, kayıt ve şifre sayfalarının ortak kabuğu. */
export function VeliAuthShell({
  title,
  lead,
  children,
}: {
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <section className="relative isolate overflow-hidden pb-16 pt-[calc(var(--header-height)+2rem)] md:pb-20 md:pt-[calc(var(--header-height)+3.5rem)]">
        <div aria-hidden className="absolute inset-0 -z-20 bg-surface-base" />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_20%_0%,rgba(109,31,46,0.10),transparent_42%),radial-gradient(ellipse_at_88%_18%,rgba(234,88,12,0.12),transparent_40%)]"
        />

        <Container>
          <div className="mx-auto w-full max-w-md">
            <div className="stack-section-intro text-center">
              <p className="type-overline club-kicker-line justify-center text-accent">
                Veli paneli
              </p>
              <h1 className="type-heading-lg text-text-primary">{title}</h1>
              <p className="type-lead mx-auto max-w-prose-lead text-text-muted">{lead}</p>
            </div>

            <div className="mt-8 rounded-2xl border border-border-subtle bg-white p-5 shadow-shell sm:p-7">
              {children}
            </div>
          </div>
        </Container>
      </section>
    </div>
  );
}
