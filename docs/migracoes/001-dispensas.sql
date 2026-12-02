-- Weethub Radar · versão final · migração 001 (SÓ ADICIONA, não altera nada existente)
-- Alertas dispensados com justificativa ("Dispensar" no Radar).
-- Rodar uma vez no SQL Editor do Supabase ANTES de mesclar o PR.
-- Sem esta tabela o app continua abrindo, mas o botão "Dispensar" falha.

create table if not exists public.dispensas (
  id          text primary key,
  alerta_id   text not null,
  cliente_id  text not null references public.clientes (id),
  motivo      text not null check (length(trim(motivo)) > 0),
  data        date not null,
  responsavel text not null default ''
);

create index if not exists dispensas_cliente_idx on public.dispensas (cliente_id);

-- Mesmo padrão das outras tabelas: RLS ligado e sem políticas
-- (só o servidor, com a chave de serviço, lê e grava).
alter table public.dispensas enable row level security;
