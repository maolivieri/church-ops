import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Ask for a sign-in link; the server (in log mode) writes it to a file. */
async function signIn(page: Page) {
  fs.rmSync(process.env.E2E_MAIL_FILE!, { force: true });
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(process.env.E2E_LEADER!);
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/enviamos um link/)).toBeVisible();
  await expect.poll(() => fs.existsSync(process.env.E2E_MAIL_FILE!)).toBe(true);
  const link = fs.readFileSync(process.env.E2E_MAIL_FILE!, "utf8");
  await page.goto(link);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.getByRole("button", { name: "Sair" })).toBeVisible();
  return link;
}

test("a visitor can read but not edit", async ({ page }) => {
  for (const path of ["/events", "/volunteers", "/ministries"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /Criar|Adicionar|Marcar/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  }
});

test("an address that is not a leader's gets the same answer and no link", async ({ page }) => {
  fs.rmSync(process.env.E2E_MAIL_FILE!, { force: true });
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill("visitante@example.test");
  await page.getByRole("button", { name: "Enviar link" }).click();
  await expect(page.getByText(/enviamos um link/)).toBeVisible();
  expect(fs.existsSync(process.env.E2E_MAIL_FILE!)).toBe(false);
});

test("a leader builds a schedule from scratch, then signs out", async ({ page }) => {
  const link = await signIn(page);

  // A used link does not sign anyone in again
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("link", { name: "Entrar" })).toBeVisible();
  await page.goto(link);
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(page.locator("p.flash")).toContainText("expirou ou já foi usado");

  await signIn(page);

  // Ministry and roles
  await page.goto("/ministries");
  await page.getByLabel("Nome do ministério").fill("Louvor");
  await page.getByRole("button", { name: "Criar ministério" }).click();
  await page.getByLabel("Nova função em Louvor").fill("Vocal");
  await page.getByRole("button", { name: "Adicionar função" }).click();
  await expect(page.getByText("Vocal · 1 por evento")).toBeVisible();

  // Volunteer who sings
  await page.goto("/volunteers");
  await page.getByLabel("Nome", { exact: true }).fill("Alice Teste");
  await page.getByLabel(/Vocal/).check();
  await page.getByRole("button", { name: "Adicionar voluntário" }).click();
  await expect(page.getByRole("heading", { name: "Alice Teste" })).toBeVisible();

  // Event and assignment
  await page.goto("/events");
  await page.getByLabel("Título").fill("Culto de domingo");
  await page.getByLabel("Data").fill("2099-01-04");
  await page.getByRole("button", { name: "Criar evento" }).click();
  await expect(page.getByRole("heading", { name: "Culto de domingo" })).toBeVisible();

  const slot = page.getByTestId("slot-Vocal");
  await expect(slot.getByText("0/1")).toBeVisible();
  await slot.getByRole("button", { name: "Escalar" }).click();
  await expect(slot.getByText("1/1")).toBeVisible();
  await expect(slot.getByText("Alice Teste")).toBeVisible();

  // The events list shows the slot as filled
  await page.goto("/events");
  await expect(page.getByRole("row", { name: /Culto de domingo/ }).getByText("1/1")).toBeVisible();

  // Signing out brings back the read-only view
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page.getByRole("button", { name: "Criar evento" })).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Culto de domingo/ })).toBeVisible();
});
