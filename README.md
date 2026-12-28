# Minhas finanças

App pessoal de controle financeiro: Next.js, Supabase, Recharts, PWA.

## 1. Supabase
1. Use um projeto novo (ou um vazio, sem tabelas com os mesmos nomes).
2. **SQL Editor**: cole e rode `supabase/migrations/20261225000000_inicial.sql` (uma única vez).
3. **Authentication → Users → Add user**: crie seu e-mail e senha (marque *Auto Confirm User*).
4. **Authentication → Sign In / Providers**: desligue *Allow new users to sign up*.
5. **SQL Editor**: abra `supabase/definir-dono.sql`, troque `SEU_EMAIL_AQUI` pelo seu e-mail e rode.
6. Em **Project Settings**, copie a *Project URL* e a *Publishable key*. Nunca use a chave `secret`/`service_role`.

Mesmo que alguém crie uma conta, o RLS só libera dados para o usuário do passo 5.

## 2. Publicar na Vercel
1. Envie esta pasta para um repositório **privado** no GitHub.
2. Em vercel.com: **Add New → Project**, importe o repositório.
3. Em **Environment Variables**, crie `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
4. **Deploy**. Se mudar as variáveis depois, publique de novo.

## 3. Instalar no Android
Abra o endereço da Vercel no Chrome, menu ⋮ → **Instalar app** (ou **Adicionar à tela inicial**).

## Rodar no computador
```bash
cp .env.example .env.local   # preencha os dois valores
npm install
npm run dev                  # http://localhost:3000
npm test
```

## Como o app calcula
- **Saldo disponível**: saldo inicial das contas + entradas − despesas ± transferências − aportes + resgates.
- **Patrimônio**: saldo disponível + valor dos investimentos.
- **Valor do investimento**: último "valor atualizado" + aportes − resgates posteriores. Sem atualização, vale o aplicado e aparece como estimativa. Nenhuma rentabilidade é presumida.
- Lançamentos com data futura ficam "agendados" e só entram nos totais na data.
- Aporte com "Nenhuma conta" registra dinheiro que já estava investido, sem descontar saldo.
- O saldo inicial de uma conta vale para todo o histórico.

## Backup
**Ajustes → Baixar backup completo** gera um JSON. **Restaurar** substitui todos os dados (se falhar, nada muda).
Faça um backup de vez em quando: no plano gratuito não conte com backups automáticos, e projetos sem uso podem ser pausados.

## Limites desta versão
- Precisa de internet (nenhum dado financeiro fica em cache no aparelho).
- Sem integração bancária, cotações ou busca do CDI.
- Recuperação de senha: redefina pelo painel do Supabase.
