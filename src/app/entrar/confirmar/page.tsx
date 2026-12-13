import { confirmLogin } from "../../actions";

export const dynamic = "force-dynamic";

/** Opening the link does not spend it (mail scanners open links); the button does. */
export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <>
      <h1>Entrar</h1>
      <form action={confirmLogin} className="card">
        <input type="hidden" name="token" value={token ?? ""} />
        <p>Confirme para entrar como líder neste navegador.</p>
        <button>Entrar</button>
      </form>
    </>
  );
}
