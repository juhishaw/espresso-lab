import type { ReactNode } from 'react';

/** "01 ——" over a big serif line. Every section opens the same way. */
export function Head({ no, title, children }: { no?: string; title: string; children?: ReactNode }) {
  return (
    <header>
      <div className="flex min-h-8 items-center gap-3">
        {no && <span className="eyebrow steady" aria-hidden="true">{no}</span>}
        <span className="h-px flex-1 bg-edge" />
        {children}
      </div>
      <h2 key={title} id="station-title" className="display title rise mt-1.5 lg:mt-4">{title}</h2>
    </header>
  );
}

/** Tasting notes in small capitals, one under the other. */
export function Notes({ items, label }: { items: string[]; label: string }) {
  return (
    <ul aria-label={label} className="eyebrow">
      {items.map((x) => <li key={x} className="border-b border-edge py-1.5">{x}</li>)}
    </ul>
  );
}
