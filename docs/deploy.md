# Publicar o church-ops (Vercel + Supabase + Resend)

Guia para o líder. Todos os valores abaixo são fictícios: troque pelos seus e
**nunca** coloque senhas ou chaves no repositório.

> O app **nunca migra o banco remoto sozinho**. Criar tabelas e aplicar
> mudanças é sempre um passo seu, na sua máquina (`npm run db:migrate`).

## 1. Criar o banco no Supabase

1. Crie um projeto no Supabase e escolha a região **South America (São Paulo)**.
2. Guarde a senha do banco em um gerenciador de senhas.
3. Em *Connect*, copie duas URLs:
   - **Pooler em modo transaction (porta 6543)**: é a que o app usa na Vercel.
     Exemplo: `postgres://postgres.abcd:SENHA@aws-0-sa-east-1.pooler.supabase.com:6543/postgres?sslmode=require`
   - **Conexão direta ou session pooler (porta 5432)**: usada só na sua
     máquina, para migrar e cadastrar o líder.

## 2. Preparar o banco (na sua máquina)

Com a URL da porta **5432** (a variável fica só no terminal, não em arquivo
versionado):

```bash
export DATABASE_URL='postgres://postgres:SENHA@db.abcd.supabase.co:5432/postgres?sslmode=require'
npm ci
npm run db:migrate
npm run db:add-leader -- lider@exemplo.com.br
```

Só uma pessoa, na sua máquina, faz isso. Agentes e a Vercel não migram o banco.

## 3. Variáveis na Vercel

Em *Settings → Environment Variables*, marque **somente Production**:

| Variável         | Valor                                                       |
| ---------------- | ----------------------------------------------------------- |
| `DATABASE_URL`   | URL do pooler, porta **6543** (passo 1)                      |
| `RESEND_API_KEY` | chave da API do Resend, por exemplo `re_xxxxxxxx`            |
| `MAIL_FROM`      | remetente, por exemplo `Escalas <escalas@exemplo.com.br>`    |
| `APP_URL`        | endereço do app, por exemplo `https://escalas.exemplo.com.br` |

**Nunca** defina `DB_MODE=local` na Vercel: ele faz o app usar um banco
temporário e os dados somem. Sem `DATABASE_URL` em produção o app não abre e
mostra o erro "DATABASE_URL is not set".

### Previews de PR

Como as variáveis estão só em Production, os previews de PR não têm banco e
mostram esse erro. É o esperado.

## 4. Resend

Sem um domínio verificado, o Resend só envia e-mails **para o dono da conta**.
Para que outros líderes recebam o link de acesso, verifique um domínio no
painel do Resend e use um `MAIL_FROM` desse domínio.

## 5. Depois de um PR que muda o banco

Quando um PR mergeado traz uma migração nova (pasta `drizzle/`):

1. Atualize o código local (`git pull`) e rode `npm ci`.
2. Exporte `DATABASE_URL` com a URL da porta 5432 (passo 2).
3. Rode `npm run db:migrate`.
4. Só então confira o app publicado.

Faça a migração logo após o deploy: até lá o app novo pode falhar ao ler
colunas que ainda não existem.
