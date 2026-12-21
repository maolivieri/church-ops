import { currentLeader } from "../session";
import { requestLogin } from "../actions";
import { Banner } from "../brand";
import { Flash, type SearchParams } from "../flash";

export const dynamic = "force-dynamic";

export default async function SignInPage({ searchParams }: { searchParams: SearchParams }) {
  const [flash, leader] = await Promise.all([searchParams, currentLeader()]);
  return (
    <>
      <div className="banner"><Banner height={96} /></div>
      <h1>Entrar</h1>
      <Flash {...flash} />
      {leader ? (
        <p>Você já entrou como {leader.email}.</p>
      ) : (
        <form action={requestLogin} className="card">
          <p className="muted">Só líderes editam as escalas. Informe seu e-mail e enviaremos um link para entrar, sem senha.</p>
          <div className="row">
            <input name="email" type="email" placeholder="seu@email.com" aria-label="E-mail" required />
            <button>Enviar link</button>
          </div>
        </form>
      )}
    </>
  );
}
