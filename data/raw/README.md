# Snapshots brutos (IBGE / SIDRA)

Estes arquivos são cópias dos valores publicados pelo IBGE na API do SIDRA,
obtidas pela primeira vez em 2026-12-14 e atualizadas automaticamente. Eles alimentam `scripts/build_dataset.py`, que gera
`app/data/poderbr_dataset.json` (o arquivo que a API carrega).

| Arquivo | Origem | Conteúdo |
|---|---|---|
| `pnadc/t7531_v10824_total.csv` | `https://apisidra.ibge.gov.br/values/t/7531/n1/all/n3/all/v/10824/p/<anos>/c1019/49243` | Rendimento médio mensal real domiciliar per capita, a preços médios do ano (R$), Brasil (código 1) e 27 UFs, 2012–2025 |
| `ipca/t1419_v69_c<cat>.csv` | `https://apisidra.ibge.gov.br/values/t/1419/n1/all/n7/all/n6/all/v/69/p/<dezembros>/c315/<cat>` | IPCA, variação acumulada no ano (%) em dezembro, 2012–2019 |
| `ipca/t7060_v69_c<cat>.csv` | `https://apisidra.ibge.gov.br/values/t/7060/n1/all/n7/all/n6/all/v/69/p/<dezembros>/c315/<cat>` | Mesmo, 2020–2025 |
| `ipca/t1419_t7060_v66_frango_brasil.csv` | tabelas 1419 e 7060, variável 66 (peso mensal), janeiro de cada ano, Brasil | Pesos de Frango inteiro e Frango em pedaços |
| `pnadc/t7531_v10824_decis.csv` | `https://apisidra.ibge.gov.br/values/t/7531/n1/all/n3/all/v/10824/p/all/c1019/49246,...,49255` | Mesma variável da 7531 para cada décimo da população ordenada pela renda domiciliar per capita (49246 = até o P10, 49247 = P10 a P20, ..., 49255 = acima do P90) |
| `pnadc/t5436_v5933_trimestral.csv` | `https://apisidra.ibge.gov.br/values/t/5436/n1/all/n3/all/v/5933/p/all/c2/6794` | PNAD Contínua trimestral: rendimento médio mensal real habitual de todos os trabalhos (R$, a preços do último trimestre publicado), Brasil e UFs |
| `pnadc/t6371_v8190_trimestral.csv` | `https://apisidra.ibge.gov.br/values/t/6371/n1/all/n3/all/v/8190/p/all/c2/6794` | PNAD Contínua trimestral: média de horas habitualmente trabalhadas por semana em todos os trabalhos |
| `bcb/sgs1619_salario_minimo.csv` | `https://api.bcb.gov.br/dados/serie/bcdata.sgs.1619/dados?formato=json` | Banco Central, série 1619: salário mínimo nominal em vigor em cada mês (R$) |
| `worldbank/icp2021.csv` | `https://api.worldbank.org/v2/sources/90/...` (ICP 2021) | Banco Mundial, Programa de Comparação Internacional: paridade de poder de compra (PPPGlob) e gasto per capita em dólares PPP (PCAP.PP) para consumo das famílias (9100000), carnes (1101120) e leite, queijo e ovos (1101140) |
| `ibge/malha_uf_minima.geojson` | `https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo+json&qualidade=minima&intrarregiao=UF` | IBGE, API de malhas v3: contorno das 27 UFs (qualidade mínima), coordenadas arredondadas a 4 casas. Usado só para desenhar o mapa. Se o download falhar, o arquivo antigo fica |

Categorias do IPCA (classificação 315): 7283 = 1107.Carnes; 7287 = 1107018.Carne
de porco; 107617 = 1110009.Frango inteiro; 107618 = 1110010.Frango em pedaços;
7355 = 1110044.Ovo de galinha.

Colunas: `area_code` é o código do SIDRA (1 = Brasil; N7 = região metropolitana,
ex. 3501 = São Paulo; N6 = município, ex. 5300108 = Brasília). `...` significa
que a área ainda não fazia parte do IPCA naquele ano (o IBGE usa esse símbolo
para "não disponível"). Nada foi preenchido à mão.

## Atualização automática

O workflow `.github/workflows/update-data.yml` roda todo dia 12 (e pode ser
rodado à mão na aba Actions). Ele executa `scripts/fetch_ibge.py`, que baixa de
novo as tabelas do IBGE listadas acima (a 1419 do IPCA terminou em 2019 e não
muda), o salário mínimo do Banco Central e o ICP do Banco Mundial (se um
desses dois estiver fora do ar, o arquivo dele fica como está e o resto segue),
refaz o JSON com `scripts/build_dataset.py`, roda os testes e só faz commit no
`main` se algum valor mudou. O commit dispara o deploy do Render.

O coletor não grava nada se uma consulta falhar, vier num formato inesperado
ou se alguma observação que já existia sumir. `manifest.json` guarda a data em
que cada fonte mudou pela última vez. Um ano novo entra no site quando o IBGE
publica tudo o que o método precisa para ele: o IPCA de dezembro (sai em
janeiro) e a renda anual da PNAD (sai no meio do ano seguinte).

Para rodar localmente: `python scripts/fetch_ibge.py && python scripts/build_dataset.py`.
O teste `test_dataset_build_is_reproducible` garante que o JSON versionado
corresponde aos CSVs.
