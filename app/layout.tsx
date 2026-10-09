import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'Ocenit.online',
  description: 'Profesionální ocenění nemovitosti online zdarma.',
};

/**
 * Root layout — jen minimální kostra. Pravidelný web (index.html, ocenit.html…)
 * je servován ze `public/` a tento layout ho nikdy nevidí.
 *
 * Přehled „Moje nemovitost" s měsíčním přeceněním byl 9. 10. 2026 vypnut —
 * hlídání ceny běží jen v CRM PTF reality (jediné místo, kde se přecenění
 * platí a e-maily posílají). /moje přesměrovává na ocenění.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="cs">
      <body style={{ margin: 0, fontFamily: 'system-ui, -apple-system, sans-serif' }}>
        {children}
      </body>
    </html>
  );
}
