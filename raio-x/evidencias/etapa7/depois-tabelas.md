<!-- Gerado por raio-x/scripts/etapa3-cobertura.mjs. Não editar à mão. -->

### Cobertura por arquivo de `src/`

| Arquivo | Comandos (cob./total) | **C0** | Decisões | Resultados (cob./total) | **C1** | Métodos executados |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/Hooks.ts` | 9/9 | **100,00%** | 3 | 5/6 | **83,33%** | 7/7 |
| `src/Instance.ts` | 193/200 | **96,50%** | 85 | 158/171 | **92,40%** | 10/10 |
| `src/Lexer.ts` | 335/352 | **95,17%** | 120 | 219/240 | **91,25%** | 12/14 |
| `src/Parser.ts` | 82/92 | **89,13%** | 18 | 49/57 | **85,96%** | 3/3 |
| `src/Renderer.ts` | 70/72 | **97,22%** | 27 | 49/54 | **90,74%** | 23/23 |
| `src/TextRenderer.ts` | 8/10 | **80,00%** | 5 | 5/10 | **50,00%** | 8/10 |
| `src/Tokenizer.ts` | 567/583 | **97,26%** | 294 | 557/588 | **94,73%** | 30/30 |
| `src/defaults.ts` | 3/3 | **100,00%** | 0 | 0/0 | **—** | 2/2 |
| `src/helpers.ts` | 118/124 | **95,16%** | 62 | 112/124 | **90,32%** | 15/15 |
| `src/marked.ts` | 33/33 | **100,00%** | 0 | 0/0 | **—** | 2/2 |
| `src/rules.ts` | 98/99 | **98,99%** | 6 | 9/12 | **75,00%** | 7/7 |
| **TOTAL** | 1516/1577 | **96,13%** | 620 | 1163/1262 | **92,16%** | 119/123 |

### Métodos com menor cobertura (pelo menos 4 resultados de decisão, ordenados por C1)

| # | Método | Arquivo:linha | Chamadas | C0 | C1 | Resultados descobertos |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `cachedLastPossibleEmStrongCloserIndex` | `src/helpers.ts:292` | 10003 | 75,00% | 50,00% | 2 |
| 2 | `cachedLastPossibleDelCloserIndex` | `src/helpers.ts:305` | 4165 | 75,00% | 50,00% | 2 |
| 3 | `_Tokenizer.paragraph` | `src/Tokenizer.ts:812` | 2217 | 100,00% | 50,00% | 2 |
| 4 | `_Renderer.image` | `src/Renderer.ts:180` | 74 | 90,91% | 66,67% | 2 |
| 5 | `isLabelEndInsideToken` | `src/Tokenizer.ts:109` | 190692 | 66,67% | 72,22% | 5 |
| 6 | `_Lexer.linkInText` | `src/Lexer.ts:337` | 60 | 86,67% | 72,22% | 5 |
| 7 | `rtrim` | `src/helpers.ts:111` | 27379 | 83,33% | 75,00% | 3 |
| 8 | `endEmStrongDelCloserScan` | `src/helpers.ts:276` | 1096 | 83,33% | 75,00% | 1 |
| 9 | `_Tokenizer.inlineText` | `src/Tokenizer.ts:1252` | 732263 | 100,00% | 75,00% | 1 |
| 10 | `_Renderer.code` | `src/Renderer.ts:25` | 392 | 100,00% | 80,00% | 2 |
| 11 | `_Renderer.link` | `src/Renderer.ts:161` | 126577 | 90,00% | 83,33% | 1 |
| 12 | `trimTrailingBlankLines` | `src/helpers.ts:135` | 387 | 100,00% | 83,33% | 1 |
| 13 | `_Parser.parseInline` | `src/Parser.ts:35` | 23 | 87,80% | 84,62% | 4 |
| 14 | `_Parser.parse` | `src/Parser.ts:27` | 1773 | 88,64% | 85,19% | 4 |
| 15 | `_Lexer.#maskBlocks` | `src/Lexer.ts:616` | 1135 | 100,00% | 90,00% | 1 |

### C1 por tipo de decisão

| Tipo | Resultados cobertos/total | C1 |
| --- | ---: | ---: |
| `if` | 577/628 | 91,88% |
| `&&` | 164/184 | 89,13% |
| `||` | 147/152 | 96,71% |
| `?:` | 134/148 | 90,54% |
| `for` | 34/34 | 100,00% |
| `while` | 34/34 | 100,00% |
| `switch` | 26/28 | 92,86% |
| `for-of` | 24/24 | 100,00% |
| `??` | 11/16 | 68,75% |
| `for-in` | 6/6 | 100,00% |
| `try/catch` | 4/6 | 66,67% |
| `do-while` | 2/2 | 100,00% |

### Relatório do próprio Node (`node-coverage.lcov`), só para comparação

| Arquivo | Linhas | Ramos | Funções |
| --- | ---: | ---: | ---: |
| `src/defaults.ts` | 80,00% | 100,00% | 100,00% |
| `src/helpers.ts` | 82,62% | 93,14% | 100,00% |
| `src/Hooks.ts` | 63,77% | 100,00% | 100,00% |
| `src/Instance.ts` | 89,85% | 96,48% | 100,00% |
| `src/Lexer.ts` | 88,54% | 97,12% | 90,00% |
| `src/marked.ts` | 41,57% | 100,00% | 100,00% |
| `src/Parser.ts` | 81,55% | 95,83% | 100,00% |
| `src/Renderer.ts` | 87,68% | 93,44% | 100,00% |
| `src/rules.ts` | 17,62% | 87,50% | 100,00% |
| `src/TextRenderer.ts` | 54,00% | 64,29% | 80,00% |
| `src/Tokenizer.ts` | 96,60% | 98,93% | 100,00% |
