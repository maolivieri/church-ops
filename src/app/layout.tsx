import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Banner } from "./brand";
import { logout } from "./actions";
import { currentPerson } from "./session";
import { MobileBar, Sidebar, type NavItem } from "./nav";
import { Button } from "@/components/ui/button";
import "./globals.css";

// Absolute URLs (og:image) need a base. Without APP_URL (e.g. local runs) the
// preview image is left out instead of pointing at localhost.
const appUrl = process.env.APP_URL?.replace(/\/$/, "");
const title = "Escalas";
const description = "Escalas de voluntários para ministérios";

export const metadata: Metadata = {
  ...(appUrl ? { metadataBase: new URL(appUrl) } : {}),
  title,
  description,
  icons: { icon: "/brand/icon.png", apple: "/brand/icon.png" },
  openGraph: {
    title,
    description,
    siteName: "Church Ops",
    ...(appUrl ? { images: [{ url: "/brand/banner.png", width: 1749, height: 390, alt: "Church Ops" }] } : {}),
  },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#ffffff" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // The public schedule (R12) has no header: no leader e-mail, no edit links.
  const isPublic = (await headers()).get("x-public-page") === "1";
  const person = isPublic ? null : await currentPerson();
  const isLeader = person?.role === "leader";
  // A signed-in volunteer gets a reduced menu (R21).
  const items: NavItem[] = [];
  if (person?.role !== "volunteer") {
    items.push(
      { href: "/events", label: "Cultos e eventos" },
      { href: "/volunteers", label: "Voluntários" },
      { href: "/ministries", label: "Ministérios" },
      { href: "/songs", label: "Músicas" },
    );
  }
  if (isLeader) items.push({ href: "/som", label: "Som" });
  if (person && !(person.role === "volunteer" && person.mustChangePassword)) {
    items.push({ href: "/minhas-escalas", label: "Minhas escalas" });
  }
  if (!person) items.push({ href: "/entrar", label: "Entrar" });

  const footer = person ? (
    <form action={logout} className="flex flex-col gap-2">
      <span className="break-all text-sidebar-foreground">{person.email}</span>
      <Button variant="outline" size="sm" className="w-full bg-transparent text-sidebar-foreground hover:bg-sidebar-active-bg hover:text-sidebar-active">
        Sair
      </Button>
    </form>
  ) : null;
  const brand = <Link href="/" className="brand-link"><Banner transparent height={32} /></Link>;

  return (
    <html lang="pt-BR">
      <body>
        {isPublic ? (
          <>
            <div className="public-brand"><Banner transparent height={44} /></div>
            <main className="content">{children}</main>
          </>
        ) : (
          <div className="min-[900px]:flex">
            <Sidebar items={items} brand={brand} footer={footer} />
            <MobileBar items={items} brand={brand} footer={footer} />
            <main className="content min-w-0 flex-1">{children}</main>
          </div>
        )}
      </body>
    </html>
  );
}
