import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { changeOwnPassword } from "../actions";
import { Flash, type SearchParams } from "../flash";
import { currentPerson } from "../session";

export const dynamic = "force-dynamic";

/** A volunteer picks a new password; forced after a temporary one (R21). */
export default async function ChangePasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const flash = await searchParams;
  const person = await currentPerson();
  if (!person) redirect(`/entrar?${new URLSearchParams({ error: "Entre para trocar a senha." })}`);
  if (person.role === "leader") redirect("/events");
  return (
    <>
      <h1>Trocar a senha</h1>
      <Flash {...flash} />
      <Card>
        <form action={changeOwnPassword}>
          {person.mustChangePassword && <p>Sua senha é provisória. Escolha uma nova para continuar.</p>}
          <p className="muted">Mínimo de 10 caracteres.</p>
          <div className="row">
            <Input name="password" type="password" aria-label="Nova senha" autoComplete="new-password" minLength={10} maxLength={128} required />
            <Input name="confirm" type="password" aria-label="Repita a nova senha" autoComplete="new-password" minLength={10} maxLength={128} required />
            <Button>Salvar senha</Button>
          </div>
        </form>
      </Card>
    </>
  );
}
