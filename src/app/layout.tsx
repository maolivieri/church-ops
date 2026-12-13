import type { Metadata } from "next";
import Link from "next/link";
import { logout } from "./actions";
import { currentLeader } from "./session";
import "./globals.css";

export const metadata: Metadata = {
  title: "Escalas",
  description: "Escalas de voluntários para ministérios",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const leader = await currentLeader();
  return (
    <html lang="pt-BR">
      <body>
        <header className="top">
          <strong>Escalas</strong>
          <nav>
            <Link href="/events">Cultos e eventos</Link>
            <Link href="/volunteers">Voluntários</Link>
            <Link href="/ministries">Ministérios</Link>
            {leader ? (
              <form action={logout} className="inline">
                <span className="muted">{leader.email}</span>
                <button className="link">Sair</button>
              </form>
            ) : (
              <Link href="/entrar">Entrar</Link>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
