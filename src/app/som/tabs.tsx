const TABS = [
  ["/som", "Canais e patches"],
  ["/som/mesa", "Etiqueta da mesa"],
  ["/som/medusas", "Medusas"],
  ["/som/traseira", "Traseira da mesa"],
  ["/som/resumo", "Resumo"],
] as const;

/** The sound area's pages. Plain links on purpose: a full page load lets the
 *  browser warn about typed channels that were not saved. */
export function SoundTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Páginas do som" className="mb-4 flex gap-1 overflow-x-auto border-b">
      {TABS.map(([href, label]) => (
        <a
          key={href}
          href={href}
          aria-current={href === current ? "page" : undefined}
          className="whitespace-nowrap border-b-2 border-transparent px-3 py-2 text-sm font-medium text-muted-foreground no-underline aria-[current=page]:border-primary aria-[current=page]:text-primary"
        >
          {label}
        </a>
      ))}
    </nav>
  );
}
