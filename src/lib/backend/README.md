# lib/backend

Clientes HTTP do backend Flask (`plasma-api`) para conta, checkout e painel
admin. Vieram do frontend da Scathon (`src/lib/*.ts`), que já consumia
exatamente estas rotas, com só os imports ajustados.

Todas as chamadas passam por `../apiClient.ts`, ou seja, pelo **mesmo domínio
da loja** (`/api/v1/*` → Flask, via `rewrites` do `next.config.ts`). Isso
mantém o cookie de sessão first-party (Safari).

Sem o Flask rodando (só o backend mock do front, que cobre login), essas
rotas respondem 404, e as telas mostram o aviso `<BackendRequired/>`.
