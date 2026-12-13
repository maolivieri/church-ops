import fs from "node:fs";

/** App address used to build links in e-mails. */
export function appUrl(): string {
  return (process.env.APP_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
}

/**
 * Send the sign-in link. With RESEND_API_KEY it goes through Resend's HTTP
 * API. Without it the link is only logged — allowed in development, tests and
 * CI, and in production only when MAIL_MODE=log is set on purpose.
 */
export async function sendLoginLink(to: string, link: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MAIL_FROM ?? "Escalas <onboarding@resend.dev>",
        to: [to],
        subject: "Seu link para entrar nas Escalas",
        text: `Abra o link para entrar (vale por 15 minutos e só funciona uma vez):\n\n${link}\n\nSe não foi você, ignore esta mensagem.`,
      }),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
    return;
  }
  if (process.env.NODE_ENV === "production" && process.env.MAIL_MODE !== "log") {
    throw new Error("RESEND_API_KEY is not set (use MAIL_MODE=log to only log links)");
  }
  console.log(`[mail] login link for ${to}: ${link}`);
  // Lets the e2e test read the link without an inbox. Only in explicit log
  // mode, so a production server never writes links to disk by accident.
  if (process.env.MAIL_MODE === "log" && process.env.DEV_MAIL_FILE) {
    fs.writeFileSync(process.env.DEV_MAIL_FILE, link);
  }
}
