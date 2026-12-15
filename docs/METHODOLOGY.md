# Methodology - PoderBR

This document outlines the core economic and statistical methodologies for calculating the Purchasing Power Index and related metrics within PoderBR.

## 1. Caveat: Product Scenario vs. Universal Truth

**The baskets defined in this platform represent specific *product scenarios*, not universal truths about Brazilian consumption.**

When we define a "Protein Basket," we are fixing a static set of goods (e.g., 5kg of Beef, 3kg of Chicken) to measure how the affordability of *that specific scenario* changes over time. Real-world consumers substitute goods when prices change (e.g., buying less beef and more chicken). Our fixed-basket approach intentionally ignores substitution effects to isolate the loss or gain of purchasing power relative to a baseline standard of living.

## 2. Core Metrics and Formulas

### 2.1 Basket Cost ($C_t$)
The total nominal cost of the configured basket for a specific geography and time period $t$.
- **Formula:** $C_t = \sum (Q_i \times P_{i,t})$
  - $Q_i$: Quantity of item $i$ in the basket (e.g., kg or dozen).
  - $P_{i,t}$: Normalized nominal price of item $i$ at time $t$ in BRL.
- **Unit:** BRL (R$)
- **Interpretation:** The absolute monetary amount required to buy the basket.

### 2.2 Income Burden ($B_t$)
The percentage of the specified income consumed by the basket cost.
- **Formula:** $B_t = (C_t / I_t) \times 100$
  - $I_t$: Nominal income at time $t$ in BRL.
- **Unit:** Percentage (%)
- **Interpretation:** "This basket consumes X% of a minimum wage worker's income."

### 2.3 Affordability Ratio ($A_t$)
How many times the income can buy the basket. This is the inverse of the income burden and serves as the raw measure of purchasing power.
- **Formula:** $A_t = I_t / C_t$
- **Unit:** Decimal (Count)
- **Interpretation:** "The income buys X baskets."

### 2.4 Purchasing Power Index ($PPI_t$)
The affordability normalized against a declared base period ($t_0$), making it easy to see relative changes over time.
- **Formula:** $PPI_t = (A_t / A_{t_0}) \times 100$
- **Unit:** Index (Base 100)
- **Interpretation:** If the index is 90, purchasing power for this specific basket has fallen by 10% compared to the base period.

## 3. Data Handling and Invalid Cases

- **Nominal vs Real:** All calculations use **nominal** prices and **nominal** income from the exact same period $t$. We do *not* deflate or inflate historical prices using the IPCA, ensuring we measure actual affordability at the time the transaction occurred.
- **Missing Data:** If the price for *any single item* in the basket is missing for period $t$, the total basket cost cannot be calculated. The entire period $t$ is marked as `partial` and returns `null` for aggregate metrics. We do not substitute with zero or interpolate missing months.
- **Zero Income:** If income is zero or missing, $B_t$, $A_t$, and $PPI_t$ are mathematically undefined and will return `null`.

## 4. Poder de compra por UF (metodologia 1.0.0, em produção)

Esta é a metodologia usada hoje pelo site (endpoints `/api/v1/meta`,
`/api/v1/states/{uf}/series`, `/api/v1/states/{uf}/comparison` e
`/api/v1/ranking`). Dados: `app/data/poderbr_dataset.json`, gerado por
`scripts/build_dataset.py` a partir de `data/raw/` (ver `data/raw/README.md`).

**Renda ($Y$).** Rendimento médio mensal real domiciliar per capita, a preços
médios do ano, PNAD Contínua anual (SIDRA 7531, variável 10824, classe Total).
Cobre Brasil e as 27 UFs, 2012–2025. Status: `source_verified`.

**Preço ($P$).** Não há preço em R$ por UF em fonte pública para as quatro
proteínas. Usamos índices do IPCA (SIDRA 1419 e 7060, variável 69, dezembro):
- carne bovina: item 1107.Carnes (majoritariamente cortes bovinos; inclui
  carne de porco e de carneiro com peso pequeno);
- carne suína: subitem 1107018.Carne de porco;
- frango: 1110009.Frango inteiro e 1110010.Frango em pedaços, combinados pela
  média ponderada com os pesos nacionais de janeiro do ano (variável 66);
- ovos: 1110044.Ovo de galinha.

Índice de dezembro: $I_{2011}=100$, $I_t = I_{t-1}(1+v_t/100)$. Média anual
aproximada: $\bar P_t = \sqrt{I_{t-1} I_t}$ (para casar com a renda, que é média
do ano).

**Geografia dos preços.** Para cada UF e ano, a variação $v_t$ vem de:
1. a área do IPCA da própria UF (capital ou região metropolitana), se existe
   naquele ano → `capital_area` (status `normalized`);
2. senão, a média simples das áreas da mesma grande região disponíveis no ano
   → `regional_average` (status `estimated`);
3. senão, o IPCA Brasil → `national`.

UFs sem área no IPCA (sempre estimadas): RO, AM, RR, AP, TO, PI, RN, PB, AL,
MT, SC. Áreas que entram depois de 2012: Grande Vitória e Campo Grande (2014);
Rio Branco, São Luís e Aracaju (2018).

**Indicadores** (ano-base $b$, ano de comparação $t$):
- variação da renda $= Y_t/Y_b$; variação do preço $= \bar P_t/\bar P_b$;
- poder de compra $= (Y_t/Y_b)/(\bar P_t/\bar P_b)$; variação em % $=(\cdot-1)\times100$;
- "compraria o mesmo?": quantidade equivalente no ano-base
  $= q_t \div$ poder de compra (mesma fatia da renda média);
- com preço digitado pelo usuário ($p_t$): $p_b = p_t \div (\bar P_t/\bar P_b)$,
  quantidade comprável $= Y/p$. O preço digitado não é guardado.

**Limites.** Índices medem mudança, não nível (não comparam preço entre UFs);
a capital representa a UF; a renda é média (não mostra faixas); a renda per
capita inclui quem não tem renda própria.

## 5. Indicadores novos (metodologia 1.1.0)

Endpoints: `/api/v1/states/{uf}/deciles`, `/api/v1/states/{uf}/minimum-wage`,
`/api/v1/states/{uf}/today` e `/api/v1/countries`. Os dados brutos ficam em
`data/raw/` e entram na atualização automática do dia 12.

**Minutos de trabalho por kg.** $h = R / (H \times 52/12)$, onde $R$ é o
rendimento médio mensal real habitual de todos os trabalhos (SIDRA 5436,
variável 5933) e $H$ as horas habituais semanais (SIDRA 6371, variável 8190),
no trimestre mais recente com os dois dados para todas as UFs. Como a 5436 é
real a preços do último trimestre, para esse trimestre ela é igual ao valor
nominal. Minutos $= p / h \times 60$.

**Preço em reais.** Não há preço oficial em R$/kg por UF para frango, porco e
ovos (DIEESE e Conab publicam só carne bovina, e não para todas as UFs). Para
não inventar valores, os indicadores em reais (minutos, kg por salário mínimo
hoje, proteína por real) usam o preço digitado pelo usuário, guardado só no
navegador (`localStorage`).

**Por faixa de renda.** Mesma fórmula do poder de compra, trocando a renda
média pela renda per capita média de cada décimo (SIDRA 7531, variável 10824,
classes 49246–49255). Todas as faixas usam o mesmo índice de preço da UF
(o IPCA não separa preço por faixa).

**Salário mínimo.** Banco Central, SGS 1619 (mensal). Média anual dos 12 meses.
Poder de compra $= (S_t/S_b)/(\bar P_t/\bar P_b)$, base 100 no ano-base, ao
lado do mesmo índice para a renda média. "Com um salário mínimo" usa o último
mês publicado.

**Proteína por real.** Custo de 100 g de proteína $= p / g \times 100$, com $g$
em gramas por unidade, da Tabela TACO (2ª ed., NEPA/Unicamp), alimento cru:
acém 20,8 g/100 g (208 g/kg), pernil suíno 20,1 g (201 g/kg), frango inteiro
com pele 16,4 g (164 g/kg, sem descontar ossos), ovo 13,0 g/100 g. A dúzia de
ovos é **estimada**: 12 × 53 g (meio da faixa "grande", Portaria MAPA/SDA
1.179/2024) × 0,9 (sem casca, estimativa nossa) = 74,4 g de proteína.

**Outros países (estimativa).** Banco Mundial, ICP 2021 (fonte 90), anos 2017
e 2021. Índice do grupo $= C \times PPP_{geral} / PPP_{grupo}$, com $C$ o
consumo das famílias per capita em PPC (série 9100000, PCAP.PP) e os PPPs do
consumo total (9100000) e do grupo: carnes (1101120) ou leite, queijo e ovos
(1101140). Normalizado com Brasil = 100 em cada ano. Limites: só dois anos,
grupos inteiros (não separa boi, porco, frango e ovo), e serve para comparar
países no mesmo ano, não anos entre si. Não usamos FAO: os preços ao
consumidor da FAO são índices por país, sem comparação de nível entre países.

**Mapa.** Contorno das UFs da API de malhas do IBGE (v3, qualidade mínima),
guardado em `data/raw/ibge/malha_uf_minima.geojson` e atualizado junto com os
outros dados. `build_dataset.py` projeta (equiretangular, longitude × cos 15°S),
ajusta a uma caixa de 1000 de largura e grava os caminhos SVG em
`poderbr_dataset.json` (endpoint `/api/v1/map`). A cor de cada estado é a
variação do poder de compra no ranking. Se o contorno não carregar, o site
mostra uma grade de quadrados.
