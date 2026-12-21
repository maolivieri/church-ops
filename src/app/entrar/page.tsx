import { currentPerson } from "../session";
import { requestLogin, signInWithPassword } from "../actions";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Banner } from "../brand";
import { Flash, type SearchParams } from "../flash";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const [flash, person] = await Promise.all([searchParams, currentPerson()]);
  return (
    <>
      <div className="banner"><Banner height={96} /></div>
      <h1>Entrar</h1>
      <Flash {...flash} />
      {person ? (
        <p>Você já entrou como {person.email}.</p>
      ) : (
        <>
          <Card>
            <form action={signInWithPassword}>
              <p className="muted">Entre com seu e-mail e senha.</p>
              <div className="row">
                <Input name="email" type="email" placeholder="seu@email.com" aria-label="E-mail" autoComplete="username" required />
                <Input name="password" type="password" aria-label="Senha" autoComplete="current-password" maxLength={128} required />
                <Button>Entrar com senha</Button>
              </div>
            </form>
          </Card>
          <Card>
            <form action={requestLogin}>
              <p className="muted">Líderes também podem receber um link por e-mail, sem senha.</p>
              <div className="row">
                <Input name="email" type="email" placeholder="seu@email.com" aria-label="Endereço para receber o link" required />
                <Button>Enviar link</Button>
              </div>
            </form>
          </Card>
        </>
      )}
    </>
  );
}
