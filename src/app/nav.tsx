"use client";

// The only client JavaScript of the app shell: highlighting the current page
// and opening/closing the mobile drawer (ADR 0009).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MenuIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export type NavItem = { href: string; label: string };

const itemClass = "block rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-active-bg/60 aria-[current=page]:bg-sidebar-active-bg aria-[current=page]:text-sidebar-active";

function NavLinks({ items, closeOnClick = false }: { items: NavItem[]; closeOnClick?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Menu principal">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {items.map((item) => {
          const current = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const link = (
            <Link href={item.href} aria-current={current ? "page" : undefined} className={cn(itemClass, "text-sidebar-foreground")}>
              {item.label}
            </Link>
          );
          return <li key={item.href}>{closeOnClick ? <SheetClose asChild>{link}</SheetClose> : link}</li>;
        })}
      </ul>
    </nav>
  );
}

/** Fixed side menu, shown from 900px up. */
export function Sidebar({ items, brand, footer }: { items: NavItem[]; brand: ReactNode; footer: ReactNode }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-4 bg-sidebar p-4 text-sidebar-foreground min-[900px]:flex">
      <div className="rounded-md bg-white p-2">{brand}</div>
      <div className="flex-1 overflow-y-auto">
        <NavLinks items={items} />
      </div>
      <div className="border-t border-sidebar-active-bg pt-3 text-sm">{footer}</div>
    </aside>
  );
}

/** Top bar with the drawer button, shown below 900px. */
export function MobileBar({ items, brand, footer }: { items: NavItem[]; brand: ReactNode; footer: ReactNode }) {
  return (
    <header className="flex items-center gap-3 border-b bg-card px-4 py-2 min-[900px]:hidden">
      <Sheet>
        <SheetTrigger
          aria-label="Abrir menu"
          className="inline-flex size-10 items-center justify-center rounded-md border border-input bg-card text-foreground"
        >
          <MenuIcon aria-hidden className="size-5" />
        </SheetTrigger>
        <SheetContent>
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Áreas do aplicativo</SheetDescription>
          <div className="flex-1 overflow-y-auto p-4">
            <NavLinks items={items} closeOnClick />
          </div>
          <div className="border-t border-sidebar-active-bg p-4 text-sm">{footer}</div>
        </SheetContent>
      </Sheet>
      {brand}
    </header>
  );
}
