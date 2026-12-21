import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Banner } from "./brand";
import { logout } from "./actions";
import { currentPerson } from "./session";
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
  return (
    <html lang="pt-BR">
      <body>
        {!isPublic && (
          <header className="top">
            <Link href="/" className="brand-link"><Banner transparent height={36} /></Link>
            <nav>
              {/* A signed-in volunteer gets a reduced header (R21). */}
              {person?.role !== "volunteer" && (
                <>
                  <Link href="/events">Cultos e eventos</Link>
                  <Link href="/volunteers">Voluntários</Link>
                  <Link href="/ministries">Ministérios</Link>
                  <Link href="/songs">Músicas</Link>
                </>
              )}
              {isLeader && <Link href="/som">Som</Link>}
              {person && !(person.role === "volunteer" && person.mustChangePassword) && <Link href="/minhas-escalas">Minhas escalas</Link>}
              {person ? (
                <form action={logout} className="inline">
                  <span className="muted">{person.email}</span>
                  <button className="link">Sair</button>
                </form>
              ) : (
                <Link href="/entrar">Entrar</Link>
              )}
            </nav>
          </header>
        )}
        {isPublic && (
          <div className="public-brand"><Banner transparent height={44} /></div>
        )}
        <main>{children}</main>
      </body>
    </html>
  );
}
