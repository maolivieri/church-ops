import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { logout } from "./actions";
import { currentPerson } from "./session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Escalas",
  description: "Escalas de voluntários para ministérios",
};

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
            <strong>Escalas</strong>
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
        <main>{children}</main>
      </body>
    </html>
  );
}
