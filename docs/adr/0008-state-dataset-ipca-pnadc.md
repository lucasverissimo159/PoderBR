# ADR 0008 — Dataset versionado por UF (PNAD Contínua + IPCA)

Data: 2026-12-14 · Status: aceito

## Contexto
O site no Render abria vazio: o banco SQLite do container zera a cada deploy ou
quando o serviço dorme, e nenhuma etapa populava geografias, cesta e preços. Os
preços CEPEA do código eram de exemplo. O pedido do produto é ver, para cada
uma das 27 UFs, como o poder de compra de carne bovina, suína, frango e ovos
mudou ao longo dos anos.

## Decisão
- Fontes: renda per capita da PNAD Contínua anual (SIDRA 7531) e índices do
  IPCA por área (SIDRA 1419/7060). Ambas cobrem 2012–2025 e são oficiais.
- Medir mudança de poder de compra por índices, sem preço em R$ inventado.
- UFs sem área no IPCA usam a média da grande região, marcada como estimada.
- Snapshots brutos em `data/raw/`, dataset derivado determinístico em
  `app/data/poderbr_dataset.json`, carregado em memória pela API. Sem banco
  para esse domínio, então nada se perde quando o Render reinicia.
- Os endpoints antigos (`/affordability`, `/quality`) continuam, mas o site
  passa a usar os novos.

## Consequências
- Atualizar exige baixar novos snapshots e rodar o script (passo manual hoje).
- Não há valores em R$/kg por UF; o usuário pode digitar o preço que paga.
