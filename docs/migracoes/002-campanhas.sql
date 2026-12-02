-- Weethub Radar · versão final · migração 002 (SÓ ADICIONA, não altera nada existente)
-- Aba Campanhas: campanhas de datas comemorativas e as revisões de antes,
-- durante e depois. Rodar uma vez no SQL Editor do Supabase ANTES de mesclar o PR.
-- Sem estas tabelas o app continua abrindo; a aba Campanhas fica vazia e
-- "Nova campanha" falha com aviso.

create table if not exists public.campanhas (
  id          text primary key,
  cliente_id  text not null references public.clientes (id),
  nome        text not null,
  importancia text not null check (importancia in ('Alta', 'Média', 'Baixa')),
  inicio      date not null,
  fim         date not null,
  check (fim >= inicio)
);

create table if not exists public.revisoes_campanha (
  id          text primary key,
  campanha_id text not null references public.campanhas (id) on delete cascade,
  ordem       integer not null,
  data        date not null,
  titulo      text not null,
  setor       text not null check (setor in ('Planejamento', 'Tráfego', 'CRM')),
  feita       boolean not null default false
);

create index if not exists campanhas_cliente_idx on public.campanhas (cliente_id);
create index if not exists revisoes_campanha_idx on public.revisoes_campanha (campanha_id);

-- Mesmo padrão das outras tabelas: RLS ligado e sem políticas.
alter table public.campanhas enable row level security;
alter table public.revisoes_campanha enable row level security;
