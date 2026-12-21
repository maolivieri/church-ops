import { currentPerson } from "../session";
import { requestLogin, signInWithPassword } from "../actions";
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
          <form action={signInWithPassword} className="card">
            <p className="muted">Entre com seu e-mail e senha.</p>
            <div className="row">
              <input name="email" type="email" placeholder="seu@email.com" aria-label="E-mail" autoComplete="username" required />
              <input name="password" type="password" aria-label="Senha" autoComplete="current-password" maxLength={128} required />
              <button>Entrar com senha</button>
            </div>
          </form>
          <form action={requestLogin} className="card">
            <p className="muted">Líderes também podem receber um link por e-mail, sem senha.</p>
            <div className="row">
              <input name="email" type="email" placeholder="seu@email.com" aria-label="Endereço para receber o link" required />
              <button>Enviar link</button>
            </div>
          </form>
        </>
      )}
    </>
  );
}
