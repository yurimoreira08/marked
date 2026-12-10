# Etapa 7 — Novos testes para o método menos coberto (`Marked.onError`)

Base: `marked` v18.2.1, branch `trabalho-v18.2.1`. Responsável: Yuri Mauriz.

## 1. Método escolhido

`Marked.onError` (`src/Instance.ts:384`) era o nº 1 do ranking da Etapa 3: **C0 50,00% e C1 33,33%**. Os
resultados sem teste eram os caminhos `silent` e `async`.

`parse` chama `this.onError(!!opt.silent, !!opt.async)` e usa a função devolvida para tratar qualquer erro.
Há quatro caminhos:

| `silent` | `async` | O que o tratador faz |
|---|---|---|
| não | não | lança o erro |
| não | sim | devolve `Promise.reject(e)` |
| sim | não | devolve `<p>An error occurred:</p><pre>…</pre>` |
| sim | sim | devolve `Promise.resolve` com esse HTML |

Em todos, a mensagem recebe `\nPlease report this to https://github.com/markedjs/marked.`. No caso `silent`, o
HTML dela é escapado.

## 2. Testes adicionados

Arquivo novo: `test/unit/onError.test.js`, com **5 testes**. Nenhum arquivo de `src/` ou de teste existente foi
alterado. O erro vem de `parse(null)`, uma entrada real da API, porque `onError` é `private`.

| Teste | Caminho |
|---|---|
| lança o erro com o aviso "Please report" | sync, sem silent |
| devolve `Promise` rejeitada | async, sem silent |
| devolve o HTML de erro | sync, silent |
| resolve com o HTML de erro | async, silent |
| escapa o HTML da mensagem (renderer que lança `<b>"x" & y</b>`) | silent |

## 3. Resultado

Medido com `node raio-x/scripts/etapa3-cobertura.mjs`, no mesmo commit de `src/` da Etapa 3.

| Item | Antes (Etapa 3) | Depois |
|---|---:|---:|
| `Marked.onError`: C0 | 50,00% (5/10) | **100,00%** (10/10) |
| `Marked.onError`: C1 | 33,33% (2/6) | **100,00%** (6/6) |
| `src/Instance.ts`: C0 / C1 | 93,00% / 88,89% | 96,50% / 92,40% |
| `src/` total: C0 | 95,69% (1509/1577) | 96,13% (1516/1577) |
| `src/` total: C1 | 91,68% (1157/1262) | 92,16% (1163/1262) |

Dos +7 comandos e +6 resultados cobertos, `onError` responde por +5 e +4. O resto é o método `parse`, que
chama `onError` (+2 e +2). Nenhum outro método mudou de cobertura.

Os números "antes" estão em `raio-x/evidencias/etapa3/` (intacta) e os "depois" em
`raio-x/evidencias/etapa7/depois-*`. Os testes unitários passam de 254 para 259, todos passando, e o ESLint não
aponta erros no arquivo novo.

## 4. Limitações

- **Cobertura não é qualidade.** C1 de 100% mostra que cada ramo executou, não que a asserção pegaria um
  defeito. Isso é o que o mutation testing do Bônus (Stryker) vai medir.
- **Oscilação entre execuções.** O V8 com instrumentação varia um pouco entre execuções (Etapa 3, seção 6).
  Esta medição foi feita no Node `v24.14.0`; a Etapa 3 usou `v22.18.0`. Os totais de `src/` coincidem (1577
  comandos, 620 decisões, 1262 resultados).
- **Reprodução.** `npm run build:esbuild` e depois `node raio-x/scripts/etapa3-cobertura.mjs`. O script
  sobrescreve `raio-x/evidencias/etapa3/`, então copie o resultado antes de comparar.

## 5. Para o Bônus (Stryker)

Alvo: `src/Instance.ts`, método `onError`. Teste: `test/unit/onError.test.js` (cerca de 100 ms). Os testes têm
asserção de valor exato para o aviso `Please report`, o texto do HTML de erro e o escape.
