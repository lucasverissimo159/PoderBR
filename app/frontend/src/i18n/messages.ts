export type Lang = "pt" | "en";

const pt = {
  "app.tagline": "Poder de compra de proteínas no Brasil, estado por estado",
  "nav.state": "Por estado",
  "nav.compare": "Comparar estados",
  "nav.methodology": "Metodologia",
  "lang.switch": "English",
  "lang.switchAria": "Mudar o idioma para inglês",
  "footer.text":
    "Dados públicos do IBGE (PNAD Contínua e IPCA). Índices, não preços de prateleira. Veja a metodologia.",
  "common.loading": "Carregando dados...",
  "common.error": "Não foi possível carregar os dados",
  "common.errorMsg": "Tente de novo em alguns segundos. Se o site estava parado, ele pode levar até um minuto para acordar.",
  "common.retry": "Tentar de novo",
  "controls.state": "Estado",
  "controls.baseYear": "Ano-base",
  "controls.targetYear": "Ano de comparação",
  "controls.protein": "Proteína",
  "protein.beef": "Carne bovina",
  "protein.pork": "Carne suína",
  "protein.chicken": "Frango",
  "protein.eggs": "Ovos",
  "unit.beef": "kg",
  "unit.pork": "kg",
  "unit.chicken": "kg",
  "unit.eggs": "dúzias",
  "unitPrice.beef": "R$/kg",
  "unitPrice.pork": "R$/kg",
  "unitPrice.chicken": "R$/kg",
  "unitPrice.eggs": "R$/dúzia",
  "state.title": "Poder de compra em {name}",
  "state.intro":
    "Compara a renda média per capita do estado com a evolução dos preços de cada proteína. Acima de zero, a renda passou a comprar mais; abaixo, menos.",
  "state.summary":
    "Entre {base} e {target}, a renda média per capita em {name} foi de {incomeBase} para {incomeTarget} por mês ({incomeChange}).",
  "card.more": "compra {value} a mais",
  "card.less": "compra {value} a menos",
  "card.same": "compra o mesmo",
  "card.detail": "Renda {income} · Preço {price}",
  "badge.estimated": "Preço estimado",
  "badge.estimatedTip":
    "Este estado não tem área própria no IPCA em parte do período; usamos a média das capitais da mesma região.",
  "chart.ppTitle": "Poder de compra ao longo dos anos ({base} = 100)",
  "chart.ppDesc":
    "Quanto da proteína a renda média per capita compra em cada ano, em relação ao ano-base. 120 significa 20% a mais que no ano-base.",
  "chart.incomeLine": "Renda (índice)",
  "table.year": "Ano",
  "table.income": "Renda per capita",
  "table.show": "Ver os números em tabela",
  "calc.title": "Compraria o mesmo?",
  "calc.intro":
    "Diga quanto compra por mês no ano de comparação. Mostramos quanto a mesma fatia da renda média compraria no ano-base.",
  "calc.qty": "Quantidade em {year}",
  "calc.result": "Em {year}: {value}",
  "calc.verdictMore": "Em {base} dava para comprar mais. O poder de compra caiu.",
  "calc.verdictLess": "Em {base} dava para comprar menos. O poder de compra subiu.",
  "calc.priceTitle": "Quer ver em quilos? (opcional)",
  "calc.priceIntro":
    "Informe o preço que você paga no ano de comparação. Usamos o índice do IPCA para estimar o preço no ano-base.",
  "calc.price": "Preço em {year}",
  "calc.priceResult":
    "A renda média per capita de {target} compra {qtyTarget}. Em {base}, com preço estimado de {priceBase}, comprava {qtyBase}.",
  "compare.title": "Comparar estados",
  "compare.intro":
    "Variação do poder de compra entre dois anos para a proteína escolhida, nos 27 estados. Ordenado do que mais ganhou ao que mais perdeu.",
  "compare.rank": "#",
  "compare.state": "Estado",
  "compare.income": "Renda",
  "compare.price": "Preço",
  "compare.pp": "Poder de compra",
  "compare.brazil": "Brasil (referência)",
  "method.title": "Metodologia e fontes",
  "method.version": "Versão da metodologia: {version}",
  "method.whatTitle": "O que o app mede",
  "method.what":
    "Para cada estado e ano, comparamos a renda média com o preço de cada proteína. O poder de compra é a renda dividida pelo preço. Como o IBGE não publica preço em reais por estado, usamos índices de preço: o app mostra quanto a capacidade de compra mudou, não quantos quilos custam em reais.",
  "method.formulaTitle": "Fórmulas",
  "method.f1": "Variação da renda = Renda(ano) ÷ Renda(ano-base)",
  "method.f2": "Variação do preço = Índice(ano) ÷ Índice(ano-base)",
  "method.f3": "Poder de compra = Variação da renda ÷ Variação do preço",
  "method.f4":
    "Compraria o mesmo? Quantidade no ano-base = Quantidade no ano de comparação ÷ Poder de compra",
  "method.incomeTitle": "Renda",
  "method.income":
    "Rendimento médio mensal domiciliar per capita (todas as fontes), a preços médios de cada ano, da PNAD Contínua anual do IBGE (tabela 7531). Cobre os 27 estados de {first} a {last}.",
  "method.pricesTitle": "Preços",
  "method.prices":
    "IPCA do IBGE (tabelas 1419 e 7060), variação acumulada em cada ano. Carne bovina usa o item Carnes (quase todo de cortes bovinos, com uma pequena parte de carne de porco e de carneiro). Carne suína usa o subitem Carne de porco. Frango combina Frango inteiro e Frango em pedaços pelos pesos nacionais de janeiro. Ovos usa Ovo de galinha. O preço médio de cada ano é aproximado pela média geométrica dos índices de dezembro do ano anterior e do ano.",
  "method.coverageTitle": "Cobertura regional dos preços",
  "method.coverage":
    "O IPCA pesquisa preços em 16 capitais e regiões metropolitanas. Um estado com área no IPCA usa os preços da sua capital. Onde não há área (ou antes de ela entrar no IPCA), usamos a média simples das áreas da mesma região, e o app marca o resultado como estimado.",
  "method.colUf": "Estado",
  "method.colArea": "Preços de",
  "method.regional": "Média da região {region}",
  "method.since": "desde {year}; antes, média da região",
  "method.limitsTitle": "Limites",
  "method.limit1":
    "Índices medem mudança, não nível: não dá para dizer que a carne é mais cara em um estado que em outro.",
  "method.limit2":
    "O preço da capital representa o estado inteiro, o que pode não valer para o interior.",
  "method.limit3":
    "A renda é uma média: não mostra como ficou cada faixa de renda.",
  "method.limit4":
    "A renda per capita inclui quem não trabalha (crianças, aposentados). É a medida do IBGE que cobre todos os estados todos os anos.",
  "method.sourcesTitle": "Fontes",
  "region.N": "Norte",
  "region.NE": "Nordeste",
  "region.SE": "Sudeste",
  "region.S": "Sul",
  "region.CO": "Centro-Oeste",
};

export type MessageKey = keyof typeof pt;

const en: Record<MessageKey, string> = {
  "app.tagline": "Protein purchasing power in Brazil, state by state",
  "nav.state": "By state",
  "nav.compare": "Compare states",
  "nav.methodology": "Methodology",
  "lang.switch": "Português",
  "lang.switchAria": "Switch language to Portuguese",
  "footer.text":
    "Public data from IBGE (PNAD Contínua and IPCA). Indices, not shelf prices. See the methodology.",
  "common.loading": "Loading data...",
  "common.error": "Couldn't load the data",
  "common.errorMsg": "Try again in a few seconds. If the site was asleep, it can take up to a minute to wake up.",
  "common.retry": "Try again",
  "controls.state": "State",
  "controls.baseYear": "Base year",
  "controls.targetYear": "Comparison year",
  "controls.protein": "Protein",
  "protein.beef": "Beef",
  "protein.pork": "Pork",
  "protein.chicken": "Chicken",
  "protein.eggs": "Eggs",
  "unit.beef": "kg",
  "unit.pork": "kg",
  "unit.chicken": "kg",
  "unit.eggs": "dozen",
  "unitPrice.beef": "R$/kg",
  "unitPrice.pork": "R$/kg",
  "unitPrice.chicken": "R$/kg",
  "unitPrice.eggs": "R$/dozen",
  "state.title": "Purchasing power in {name}",
  "state.intro":
    "Compares the state's average per capita income with how each protein's price changed. Above zero, income buys more; below zero, less.",
  "state.summary":
    "Between {base} and {target}, average per capita income in {name} went from {incomeBase} to {incomeTarget} a month ({incomeChange}).",
  "card.more": "buys {value} more",
  "card.less": "buys {value} less",
  "card.same": "buys the same",
  "card.detail": "Income {income} · Price {price}",
  "badge.estimated": "Estimated price",
  "badge.estimatedTip":
    "This state has no IPCA survey area for part of the period; we use the average of the state capitals in the same region.",
  "chart.ppTitle": "Purchasing power over the years ({base} = 100)",
  "chart.ppDesc":
    "How much of each protein average per capita income buys each year, relative to the base year. 120 means 20% more than in the base year.",
  "chart.incomeLine": "Income (index)",
  "table.year": "Year",
  "table.income": "Per capita income",
  "table.show": "Show the numbers as a table",
  "calc.title": "Could you buy the same?",
  "calc.intro":
    "Tell us how much you buy a month in the comparison year. We show what the same share of average income would buy in the base year.",
  "calc.qty": "Amount in {year}",
  "calc.result": "In {year}: {value}",
  "calc.verdictMore": "In {base} you could buy more. Purchasing power fell.",
  "calc.verdictLess": "In {base} you could buy less. Purchasing power rose.",
  "calc.priceTitle": "Want it in kilos? (optional)",
  "calc.priceIntro":
    "Enter the price you pay in the comparison year. We use the IPCA index to estimate the base-year price.",
  "calc.price": "Price in {year}",
  "calc.priceResult":
    "Average per capita income in {target} buys {qtyTarget}. In {base}, at an estimated price of {priceBase}, it bought {qtyBase}.",
  "compare.title": "Compare states",
  "compare.intro":
    "Change in purchasing power between two years for the chosen protein, across all 27 states. Sorted from the biggest gain to the biggest loss.",
  "compare.rank": "#",
  "compare.state": "State",
  "compare.income": "Income",
  "compare.price": "Price",
  "compare.pp": "Purchasing power",
  "compare.brazil": "Brazil (reference)",
  "method.title": "Methodology and sources",
  "method.version": "Methodology version: {version}",
  "method.whatTitle": "What the app measures",
  "method.what":
    "For each state and year, we compare average income with the price of each protein. Purchasing power is income divided by price. Because IBGE does not publish prices in reais by state, we use price indices: the app shows how buying capacity changed, not how many reais a kilo costs.",
  "method.formulaTitle": "Formulas",
  "method.f1": "Income change = Income(year) ÷ Income(base year)",
  "method.f2": "Price change = Index(year) ÷ Index(base year)",
  "method.f3": "Purchasing power = Income change ÷ Price change",
  "method.f4":
    "Could you buy the same? Base-year amount = Comparison-year amount ÷ Purchasing power",
  "method.incomeTitle": "Income",
  "method.income":
    "Average monthly household per capita income (all sources), at each year's average prices, from IBGE's annual PNAD Contínua (table 7531). Covers all 27 states from {first} to {last}.",
  "method.pricesTitle": "Prices",
  "method.prices":
    "IBGE's IPCA consumer price index (tables 1419 and 7060), change accumulated over each year. Beef uses the Meats item (mostly beef cuts, with a small share of pork and mutton). Pork uses the Pork subitem. Chicken combines Whole chicken and Chicken parts using January national weights. Eggs uses Chicken eggs. Each year's average price is approximated by the geometric mean of the December indices of the previous year and of the year.",
  "method.coverageTitle": "Regional price coverage",
  "method.coverage":
    "The IPCA surveys prices in 16 state capitals and metro areas. A state with an IPCA area uses its capital's prices. Where there is no area (or before it joined the IPCA), we use the simple average of areas in the same region, and the app marks the result as estimated.",
  "method.colUf": "State",
  "method.colArea": "Prices from",
  "method.regional": "{region} region average",
  "method.since": "since {year}; before that, region average",
  "method.limitsTitle": "Limitations",
  "method.limit1":
    "Indices measure change, not levels: they can't tell you that beef costs more in one state than another.",
  "method.limit2":
    "The capital's prices stand in for the whole state, which may not hold for inland cities.",
  "method.limit3": "Income is an average: it doesn't show how each income group fared.",
  "method.limit4":
    "Per capita income includes people who don't work (children, retirees). It is the IBGE measure that covers every state every year.",
  "method.sourcesTitle": "Sources",
  "region.N": "North",
  "region.NE": "Northeast",
  "region.SE": "Southeast",
  "region.S": "South",
  "region.CO": "Center-West",
};

export const messages: Record<Lang, Record<MessageKey, string>> = { pt, en };
