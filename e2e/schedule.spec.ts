import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The sign-in throttle (3 links per e-mail per 15 minutes) leaves no room for
 * a fourth sign-in in this file. The share-link test keeps its session here
 * and the repertoire test reuses it instead of asking for another link.
 */
type Session = Awaited<ReturnType<ReturnType<Page["context"]>["storageState"]>>;
let leaderSession: Session | null = null;

/** Ask for a sign-in link; the server (in log mode) writes it to a file. */
async function signIn(page: Page) {
  fs.rmSync(process.env.E2E_MAIL_FILE!, { force: true });
  await page.goto("/entrar");
  await page.getByLabel("Endereço para receber o link").fill(process.env.E2E_LEADER!);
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
  await page.getByLabel("Endereço para receber o link").fill("visitante@example.test");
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

test("a leader shares a read-only schedule link that a visitor can open", async ({ page, browser }) => {
  await signIn(page);
  leaderSession = await page.context().storageState();
  await page.goto("/ministries");
  await page.getByLabel("Nome do ministério").fill("Recepção");
  await page.getByRole("button", { name: "Criar ministério" }).click();
  await page.getByLabel("Nova função em Recepção").fill("Porta");
  await page.getByRole("region", { name: "Recepção" }).getByRole("button", { name: "Adicionar função" }).click();
  await expect(page.getByText("Porta · 1 por evento")).toBeVisible();
  await page.goto("/events");
  await page.getByLabel("Título").fill("Culto aberto");
  await page.getByLabel("Data").fill("2099-02-01");
  await page.getByRole("button", { name: "Criar evento" }).click();
  await expect(page.getByRole("heading", { name: "Culto aberto" })).toBeVisible();

  await page.goto("/events");
  await page.getByRole("button", { name: "Gerar link" }).click();
  const link = await page.getByLabel("Link da escala").inputValue();
  expect(link).toContain("/escala/");

  // A visitor (no cookies) sees the schedule, with no header, forms or e-mail
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "Culto aberto" })).toBeVisible();
  // The earlier test's service is also listed, so look inside this one
  const service = visitor.getByRole("region", { name: "Culto aberto" });
  await expect(service.getByText("Porta:")).toBeVisible();
  await expect(service.getByRole("listitem").filter({ hasText: "Porta:" }).first().getByText("vaga aberta")).toBeVisible();
  await expect(visitor.getByRole("link")).toHaveCount(0);
  await expect(visitor.getByRole("button")).toHaveCount(0);
  // The logo is the only addition: an image, no link
  await expect(visitor.getByRole("img", { name: "Church Ops" })).toBeVisible();
  await expect(visitor.locator('link[rel="icon"]')).toHaveAttribute("href", /\/brand\/icon\.png/);

  // Even a signed-in leader opening it sees no header (so no e-mail)
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Culto aberto" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText(process.env.E2E_LEADER!);

  // Renewing kills the old link
  await page.goto("/events");
  await page.getByRole("button", { name: "Gerar novo link" }).click();
  // The old link is still on the page until the redirect lands; wait for it
  await expect(page.getByText("Link da escala atualizado")).toBeVisible();
  const renewed = await page.getByLabel("Link da escala").inputValue();
  expect(renewed).not.toBe(link);
  expect((await visitor.goto(link))?.status()).toBe(404);
  expect((await visitor.goto(renewed))?.status()).toBe(200);
});

test("the sign-in page shows the banner, and every page has the app icon", async ({ page }) => {
  await page.goto("/entrar");
  const banner = page.getByRole("img", { name: "Church Ops" }).last();
  await expect(banner).toBeVisible();
  expect(await banner.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /\/brand\/icon\.png/);
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /\/brand\/icon\.png/);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  // The header logo leads home
  await expect(page.getByRole("link", { name: "Church Ops" })).toHaveAttribute("href", "/");
});

test("a made-up schedule link is a 404", async ({ page }) => {
  expect((await page.goto("/escala/inventado"))?.status()).toBe(404);
});

test("a visitor does not see the schedule link block", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByTestId("share-link")).toHaveCount(0);
});

test("a leader builds a repertoire that the public link shows in order", async ({ browser, baseURL }) => {
  // Reuse the earlier session when there is one (see the note at the top)
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);
  await page.goto("/songs");
  for (const title of ["Música A", "Música B"]) {
    await page.getByLabel("Título da música").fill(title);
    await page.getByRole("button", { name: "Cadastrar música" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: title })).toBeVisible();
  }
  await page.getByLabel("Título da música").fill("música a");
  await page.getByRole("button", { name: "Cadastrar música" }).click();
  await expect(page.getByText("Já existe uma música com esse título.")).toBeVisible();

  await page.goto("/events");
  await page.getByLabel("Título").fill("Culto com repertório");
  await page.getByLabel("Data").fill("2099-03-01");
  await page.getByRole("button", { name: "Criar evento" }).click();
  await expect(page.getByRole("heading", { name: "Culto com repertório" })).toBeVisible();

  const repertoire = page.getByRole("region", { name: "Repertório" });
  for (const [title, key] of [["Música A", "G"], ["Música B", "D"]]) {
    await repertoire.getByLabel("Música para o repertório").selectOption({ label: title });
    await repertoire.getByLabel("Tom neste culto").fill(key);
    await repertoire.getByRole("button", { name: "Adicionar ao repertório" }).click();
    await expect(repertoire.getByRole("listitem").filter({ hasText: title })).toBeVisible();
  }
  await repertoire.getByRole("button", { name: "Subir Música B" }).click();
  await expect(repertoire.getByRole("listitem").first()).toContainText("Música B");

  await page.goto("/events");
  // A link may already exist (from the share-link test): renewing it replaces
  // the one on the page only after the redirect lands, so wait for a new value.
  const linkField = page.getByLabel("Link da escala");
  const before = (await linkField.count()) ? await linkField.inputValue() : null;
  await page.getByRole("button", { name: /Gerar (novo )?link/ }).click();
  await expect(linkField).toBeVisible();
  await expect.poll(() => linkField.inputValue()).not.toBe(before);
  const link = await linkField.inputValue();
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  const items = visitor.getByRole("region", { name: "Culto com repertório" }).getByRole("listitem");
  await expect(items.nth(0)).toContainText("Música B · tom D");
  await expect(items.nth(1)).toContainText("Música A · tom G");
});

test("a leader saves a chart that every viewer sees in the service's key", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);

  await page.goto("/songs");
  await page.getByLabel("Título da música").fill("Cifra Teste");
  await page.getByLabel("Tom padrão").fill("G");
  await page.getByRole("button", { name: "Cadastrar música" }).click();
  const song = page.getByRole("listitem").filter({ hasText: "Cifra Teste" });
  await song.getByText("Adicionar cifra").click();
  await song.getByRole("textbox", { name: "Cifra de Cifra Teste" }).fill("G   D/F#   Em7\nGrande é o Senhor");
  await song.getByRole("button", { name: "Salvar cifra de Cifra Teste" }).click();

  await page.goto("/events");
  await page.getByLabel("Título").fill("Culto com cifra");
  await page.getByLabel("Data").fill("2099-04-05");
  await page.getByRole("button", { name: "Criar evento" }).click();
  const repertoire = page.getByRole("region", { name: "Repertório" });
  await repertoire.getByLabel("Música para o repertório").selectOption({ label: "Cifra Teste" });
  await repertoire.getByLabel("Tom neste culto").fill("A");
  await repertoire.getByRole("button", { name: "Adicionar ao repertório" }).click();
  await repertoire.getByText("Cifra", { exact: true }).click();
  await expect(repertoire.locator("pre")).toHaveText("A   E/G#   F#m7\nGrande é o Senhor");

  // A visitor sees it too and cannot edit it
  const visitor = await (await browser.newContext({ baseURL })).newPage();
  await visitor.goto(page.url());
  await visitor.getByRole("region", { name: "Repertório" }).getByText("Cifra", { exact: true }).click();
  await expect(visitor.locator("pre")).toHaveText("A   E/G#   F#m7\nGrande é o Senhor");
  await visitor.goto("/songs");
  await expect(visitor.getByRole("button", { name: /Salvar cifra/ })).toHaveCount(0);
});

test("a leader saves and restores sound versions; a visitor with the link sees them and gets the PDFs", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);

  // A visitor is sent to sign in
  const stranger = await (await browser.newContext({ baseURL })).newPage();
  await stranger.goto("/som");
  await expect(stranger).toHaveURL(/\/entrar/);

  await page.goto("/som");
  await expect(page.getByRole("columnheader", { name: "A · entrada da mesa" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "A · conector da medusa" })).toBeVisible();
  await page.getByLabel("Fader 1 A · nome").fill("Voz 1");
  await page.getByLabel("Fader 1 A · entrada da mesa").fill("1");
  await page.getByLabel("Fader 1 A · conector").fill("01e");
  await page.getByLabel("Fader 1 A · cor do microfone").selectOption("rosa");
  await page.getByLabel("Fader 1 · A = B").check();
  await page.getByLabel("Fader 2 A · nome").fill("Violão");
  await page.getByLabel("Fader 2 A · entrada da mesa").fill("2");
  await page.getByLabel("Fader 2 A · conector").fill("01E"); // same connector, other input → warning
  await page.getByLabel("Nota da versão").fill("primeira");
  await page.getByRole("button", { name: "Salvar nova versão" }).click();
  await expect(page.getByRole("status")).toContainText("Versão salva, com 1 aviso");
  await expect(page.getByRole("region", { name: "Avisos do patch" })).toContainText("conector 01E");

  await page.getByLabel("Mix 1 · nome").fill("Monitor chão");
  await page.getByRole("button", { name: "Salvar nova versão" }).click();
  const versions = page.getByRole("region", { name: "Versões" });
  await expect(versions.getByRole("listitem")).toHaveCount(2);
  await expect(versions.getByRole("listitem").first()).toContainText("atual");

  // Restoring the first version adds a third; none is lost
  await page.getByRole("button", { name: /Restaurar versão/ }).last().click();
  await expect(versions.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByLabel("Mix 1 · nome")).toHaveValue("");

  // Desk label: typing a size changes the preview and what gets printed, before saving
  const tabs = page.getByRole("navigation", { name: "Páginas do som" });
  await tabs.getByRole("link", { name: "Etiqueta da mesa" }).click();
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toBeVisible();
  const preview = page.getByRole("region", { name: "Prévia da etiqueta" });
  await expect(preview.locator("[data-fader]")).toHaveCount(30);
  await expect(preview.locator('[data-fader="1"]')).toContainText("1 VOZ 1");
  await expect(preview.locator('[data-fader="1"] [data-color="rosa"]')).toHaveCount(1);
  const width = () => preview.locator('[data-fader="2"]').evaluate((e) => e.getBoundingClientRect().width);
  const widthBefore = await width();
  await page.getByLabel("Largura da etiqueta (mm)").fill("39");
  await expect.poll(async () => (await width()) / widthBefore).toBeCloseTo(1.5, 1);
  await expect(page.getByRole("link", { name: "Imprimir com os canais" })).toHaveAttribute("href", /cfg\.w=39/);
  await page.getByRole("button", { name: "Salvar medidas" }).click();
  await expect(page.getByRole("status")).toContainText("Medidas salvas");
  await expect(page.getByLabel("Largura da etiqueta (mm)")).toHaveValue("39");
  expect((await page.request.get("/som/pdf/etiqueta?cfg.w=999")).status()).toBe(400);

  // Snakes, back of the desk (no channel names) and summary
  await tabs.getByRole("link", { name: "Medusas" }).click();
  await expect(page.getByRole("region", { name: "Medusa esquerda" })).toContainText("Voz 1");
  await tabs.getByRole("link", { name: "Traseira da mesa" }).click();
  const rear = page.getByRole("region", { name: "Entradas na traseira da mesa" });
  await expect(rear.getByRole("listitem").first()).toHaveText("IN 101E");
  await expect(rear).not.toContainText("Voz 1");
  await page.getByLabel(/Onde fica a entrada 1/).selectOption("cima-direita");
  await page.getByRole("button", { name: "Salvar posição" }).click();
  await expect(rear.getByRole("listitem").first()).toContainText("IN 16");
  await tabs.getByRole("link", { name: "Resumo" }).click();
  await expect(page.getByRole("region", { name: "Canais" })).toContainText("Voz 1");
  await expect(page.getByRole("region", { name: "Canais" }).getByRole("columnheader")).toHaveText(["Fader", "Página A", "Patch", "Página B", "Patch"]);
  await expect(page.getByRole("region", { name: "Canais" }).getByRole("row").nth(1)).toContainText("IN 101E");
  await expect(page.getByRole("link", { name: "Imprimir resumo" })).toBeVisible();

  // Saving the channels keeps the sizes set on the label page
  await tabs.getByRole("link", { name: "Canais e patches" }).click();
  await expect(page.getByLabel("Medusa D · cor")).toHaveValue("rosa");
  await page.getByLabel("Medusa E · cor").selectOption("verde");
  await expect(page.getByLabel("Fader 1 A · nome")).toHaveValue("Voz 1");
  await page.getByRole("button", { name: "Salvar nova versão" }).click();
  await expect(page.getByRole("status")).toContainText("Versão salva");
  await tabs.getByRole("link", { name: "Etiqueta da mesa" }).click();
  await expect(page.getByLabel("Largura da etiqueta (mm)")).toHaveValue("39");
  await page.goto("/som/resumo");
  await expect(page.locator('[data-connector="01E"]').first()).toHaveCSS("background-color", "rgb(211, 249, 216)");
  await expect(page.getByText("Verde = Medusa esquerda · Rosa = Medusa direita")).toBeVisible();
  await stranger.goto("/som/mesa");
  await expect(stranger).toHaveURL(/\/entrar/);

  // PDFs
  for (const kind of ["etiqueta", "calibracao", "modelo-etiqueta", "modelo-etiqueta-ab", "medusas", "modelo-medusas", "traseira", "modelo-traseira", "resumo"]) {
    const res = await page.request.get(`/som/pdf/${kind}`);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toBe("application/pdf");
    expect((await res.body()).subarray(0, 4).toString()).toBe("%PDF");
  }
  expect((await stranger.request.get("/som/pdf/etiqueta", { maxRedirects: 0 })).status()).toBe(303);

  // The visitor link is the leader's schedule link
  await page.goto("/events");
  const field = page.getByLabel("Link da escala");
  const before = (await field.count()) ? await field.inputValue() : null;
  await page.getByRole("button", { name: /Gerar (novo )?link/ }).click();
  await expect(field).toBeVisible();
  await expect.poll(() => field.inputValue()).not.toBe(before);
  const token = (await field.inputValue()).split("/escala/")[1];

  const visitor = await (await browser.newContext({ baseURL })).newPage();
  await visitor.goto(`/som/${token}`);
  await expect(visitor.getByRole("heading", { name: "Som" })).toBeVisible();
  await expect(visitor.getByRole("region", { name: "Faders" })).toContainText("Voz 1");
  await expect(visitor.locator("body")).not.toContainText(process.env.E2E_LEADER!);
  await expect(visitor.getByRole("button")).toHaveCount(0);
  await expect(visitor.getByRole("link", { name: "Entrar" })).toHaveCount(0);
  expect((await visitor.request.get(`/som/${token}/pdf/etiqueta`)).status()).toBe(200);
  expect((await visitor.goto("/som/inventado"))?.status()).toBe(404);
  expect((await visitor.request.get("/som/inventado/pdf/etiqueta")).status()).toBe(404);
});

test("a leader gives a volunteer a temporary password; she changes it, sees only her services and cannot edit", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);

  await page.goto("/ministries");
  if (!(await page.getByText("Porta · 1 por evento").count())) {
    await page.getByLabel("Nome do ministério").fill("Recepção");
    await page.getByRole("button", { name: "Criar ministério" }).click();
    await page.getByLabel("Nova função em Recepção").fill("Porta");
    await page.getByRole("region", { name: "Recepção" }).getByRole("button", { name: "Adicionar função" }).click();
  }
  await page.goto("/volunteers");
  await page.getByLabel("Nome", { exact: true }).fill("Ana Teste");
  await page.getByLabel("E-mail", { exact: true }).fill("Ana@Example.test");
  await page.getByLabel(/Porta/).check();
  await page.getByRole("button", { name: "Adicionar voluntário" }).click();
  await expect(page.getByRole("heading", { name: "Ana Teste" })).toBeVisible();

  // The same e-mail (any case) cannot be used twice
  await page.getByLabel("Nome", { exact: true }).fill("Outra Ana");
  await page.getByLabel("E-mail", { exact: true }).fill("ana@example.test");
  await page.getByRole("button", { name: "Adicionar voluntário" }).click();
  await expect(page.getByText("Já existe um voluntário com esse e-mail.")).toBeVisible();

  // A service where Ana is on the door
  await page.goto("/events");
  await page.getByLabel("Título").fill("Culto da Ana");
  await page.getByLabel("Data").fill("2099-05-03");
  await page.getByRole("button", { name: "Criar evento" }).click();
  const slot = page.getByTestId("slot-Porta");
  await slot.getByRole("button", { name: "Escalar" }).click();
  await expect(slot.getByText("Ana Teste")).toBeVisible();

  // Temporary password
  await page.goto("/volunteers");
  await page.getByLabel("Senha provisória de Ana Teste").fill("provisoria-2099");
  await page.getByRole("region", { name: "Ana Teste" }).getByRole("button", { name: "Definir senha provisória" }).click();
  await expect(page.getByText("Senha provisória definida")).toBeVisible();

  const ana = await (await browser.newContext({ baseURL })).newPage();

  // Wrong password and unknown e-mail look the same
  const failure = async (email: string, password: string) => {
    await ana.goto("/entrar");
    await ana.getByLabel("E-mail", { exact: true }).fill(email);
    await ana.getByLabel("Senha", { exact: true }).fill(password);
    await ana.getByRole("button", { name: "Entrar com senha" }).click();
    return ana.locator("p.flash").innerText();
  };
  const wrong = await failure("ana@example.test", "senha-errada-123");
  expect(wrong).toContain("incorretos");
  expect(await failure("ninguem@example.test", "senha-errada-123")).toBe(wrong);

  await ana.goto("/entrar");
  await ana.getByLabel("E-mail", { exact: true }).fill("ana@example.test");
  await ana.getByLabel("Senha", { exact: true }).fill("provisoria-2099");
  await ana.getByRole("button", { name: "Entrar com senha" }).click();
  await expect(ana).toHaveURL(/\/trocar-senha/);

  // Nothing else opens before the password is changed
  await ana.goto("/events");
  await expect(ana).toHaveURL(/\/trocar-senha/);
  await ana.getByLabel("Nova senha", { exact: true }).fill("senha-da-ana-2099");
  await ana.getByLabel("Repita a nova senha").fill("senha-da-ana-2099");
  await ana.getByRole("button", { name: "Salvar senha" }).click();
  await expect(ana).toHaveURL(/\/minhas-escalas/);
  await expect(ana.getByRole("row", { name: /Culto da Ana/ })).toContainText("Porta");
  await expect(ana.getByRole("row", { name: /Culto da Ana/ })).toContainText("Recepção");
  await expect(ana.getByRole("button", { name: "Sair" })).toBeVisible();
  await expect(ana.getByRole("link", { name: "Voluntários" })).toHaveCount(0);

  // A leader's page sends her back with "Sem permissão"
  for (const path of ["/volunteers", "/events", "/ministries", "/songs", "/som"]) {
    await ana.goto(path);
    await expect(ana).toHaveURL(/\/minhas-escalas/);
    await expect(ana.getByText("Sem permissão.")).toBeVisible();
  }
  await expect(ana.getByRole("button", { name: /Criar|Adicionar|Escalar|Marcar/ })).toHaveCount(0);

  // Signing out, then back in with the new password
  await ana.getByRole("button", { name: "Sair" }).click();
  await ana.goto("/entrar");
  await ana.getByLabel("E-mail", { exact: true }).fill("ana@example.test");
  await ana.getByLabel("Senha", { exact: true }).fill("senha-da-ana-2099");
  await ana.getByRole("button", { name: "Entrar com senha" }).click();
  await expect(ana).toHaveURL(/\/minhas-escalas/);
});

test("the side menu shows each person only their areas and marks the current page", async ({ browser, baseURL, page }) => {
  // A visitor: the read-only areas and "Entrar", no Som or Minhas escalas
  await page.goto("/events");
  const visitorMenu = page.getByRole("navigation", { name: "Menu principal" });
  await expect(visitorMenu.getByRole("link")).toHaveText(["Cultos e eventos", "Voluntários", "Ministérios", "Músicas", "Entrar"]);

  // A leader (desktop): every area, the current one marked
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const leader = await context.newPage();
  if (!leaderSession) await signIn(leader);
  await leader.goto("/songs");
  const menu = leader.getByRole("navigation", { name: "Menu principal" });
  await expect(menu.getByRole("link")).toHaveText(["Cultos e eventos", "Voluntários", "Ministérios", "Músicas", "Som", "Minhas escalas"]);
  await expect(menu.locator('[aria-current="page"]')).toHaveText("Músicas");
  await expect(leader.getByRole("button", { name: "Sair" })).toBeVisible();
  await expect(leader.getByRole("button", { name: "Abrir menu" })).toBeHidden();
});

test("on a phone the menu opens as a drawer that closes on a choice and on Escape", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 800 },
    ...(leaderSession ? { storageState: leaderSession } : {}),
  });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);
  await page.goto("/events");

  // A plain locator: while the drawer is open the page behind it is aria-hidden
  const toggle = page.locator('button[aria-label="Abrir menu"]');
  await expect(page.getByRole("navigation", { name: "Menu principal" })).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const drawer = page.getByRole("dialog");
  await drawer.getByRole("link", { name: "Músicas" }).click();
  await expect(page).toHaveURL(/\/songs/);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Escape closes it and the focus goes back to the button
  await toggle.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("the public schedule link has no menu", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, ...(leaderSession ? { storageState: leaderSession } : {}) });
  const page = await context.newPage();
  if (!leaderSession) await signIn(page);
  await page.goto("/events");
  const field = page.getByLabel("Link da escala");
  const before = (await field.count()) ? await field.inputValue() : null;
  await page.getByRole("button", { name: /Gerar (novo )?link/ }).click();
  await expect(field).toBeVisible();
  await expect.poll(() => field.inputValue()).not.toBe(before);
  const link = await field.inputValue();

  const visitor = await (await browser.newContext({ baseURL })).newPage();
  await visitor.goto(link);
  await expect(visitor.getByRole("navigation")).toHaveCount(0);
  await expect(visitor.getByRole("button", { name: "Abrir menu" })).toHaveCount(0);
});
