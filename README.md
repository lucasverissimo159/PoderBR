# PoderBR

PoderBR is a public analytics platform designed to explain how income and prices affect purchasing power in Brazil.

## Mission

Our central question is:
> Given a location, period, and income basis, what is the cost of a standardized basket of proteins, how much of the income does it consume, and how has this purchasing power changed over time?

We start with the proteins domain (beef, pork, chicken, eggs) and will evolve to other consumption categories.

## O que o site mostra hoje

Para cada um dos 27 estados (e o Brasil), de 2012 a 2025: se a renda média per
capita passou a comprar mais ou menos carne bovina, carne suína, frango e ovos;
comparação entre dois anos quaisquer; ranking dos estados; e a calculadora
"compraria o mesmo?". Também: minutos de trabalho e kg por salário mínimo
com o preço que a pessoa digita, poder de compra por faixa de renda, salário
mínimo ano a ano, custo da proteína, mapa dos estados e uma comparação
estimada com outros países. Interface em português e inglês. Fontes: IBGE
(PNAD Contínua, tabelas 7531, 5436 e 6371; IPCA, tabelas 1419 e 7060), Banco
Central (SGS 1619), Banco Mundial (ICP 2021) e Tabela TACO. Metodologia em
`docs/METHODOLOGY.md` (seções 4 e 5) e na página Metodologia do site.

Os dados se atualizam sozinhos todo dia 12 pelo workflow `Atualizar dados do IBGE` (ver `data/raw/README.md`). Para rodar à mão: `python scripts/fetch_ibge.py && python scripts/build_dataset.py`.

## Core Principles

- **Evidence first:** Primary sources, documented provenance.
- **No fabricated observations:** Missing data remains missing unless explicitly imputed by versioned methods.
- **Methodology is product:** Every indicator has a formula, unit, hypothesis, and reference.
- **Reproducibility:** Transformations are deterministic and rerunnable.
- **Privacy by default:** Anonymous user inputs are not persisted.

## For Developers and AI Agents

This repository is designed to be worked on by humans and AI agents (like Jules) collaboratively.

*   Please read `AGENTS.md` for non-negotiable principles and agent protocols.
*   See `docs/PROJECT_CONTEXT.md` for product details.
*   See `docs/ORCHESTRATION.md` for agent roles and execution graphs.
*   See `docs/CONTRIBUTING.md` for local setup and contribution guidelines.

## Local Setup

To set up the repository deterministically:

```bash
./scripts/setup.sh
```

This will set up the Python environment using `uv`, install dependencies, run linters, and execute the test suite.
