## Placar por rodada

| Rodada | Testes | Mutantes | Mortos | Sobreviventes | Mutation score |
| --- | --- | ---: | ---: | ---: | ---: |
| antes | suíte oficial da v18.2.1 | 16 | 3 | 13 | **18,75%** |
| depois | + `onError.test.js` (Etapa 7) | 16 | 13 | 3 | **81,25%** |
| proposta | + `onError.test.js` ajustado (2 asserções) | 16 | 16 | 0 | **100,00%** |

## Os 16 mutantes

| # | Linha | Mutação | Original → mutante | Antes | Depois | Proposta |
| ---: | --- | --- | --- | :---: | :---: | :---: |
| 0 | 384:52 | esvazia o bloco | `{ …` → `{}` | **vivo** | morto | morto |
| 1 | 385:52 | esvazia o bloco | `{ …` → `{}` | morto | morto | morto |
| 2 | 386:20 | troca a string | `'\nPlease report this to https://github.com/m…` → `""` | **vivo** | morto | morto |
| 3 | 388:11 | fixa a condição | `silent` → `true` | morto | morto | morto |
| 4 | 388:11 | fixa a condição | `silent` → `false` | **vivo** | morto | morto |
| 5 | 388:19 | esvazia o bloco | `{ …` → `{}` | **vivo** | morto | morto |
| 6 | 389:21 | troca a string | `'<p>An error occurred:</p><pre>'` → `""` | **vivo** | morto | morto |
| 7 | 390:44 | troca a string | `''` → `"Stryker was here!"` | **vivo** | morto | morto |
| 8 | 390:48 | inverte o booleano | `true` → `false` | **vivo** | **vivo** | morto |
| 9 | 391:13 | troca a string | `'</pre>'` → `""` | **vivo** | morto | morto |
| 10 | 392:13 | fixa a condição | `async` → `true` | **vivo** | morto | morto |
| 11 | 392:13 | fixa a condição | `async` → `false` | **vivo** | **vivo** | morto |
| 12 | 392:20 | esvazia o bloco | `{ …` → `{}` | **vivo** | **vivo** | morto |
| 13 | 398:11 | fixa a condição | `async` → `true` | morto | morto | morto |
| 14 | 398:11 | fixa a condição | `async` → `false` | **vivo** | morto | morto |
| 15 | 398:18 | esvazia o bloco | `{ …` → `{}` | **vivo** | morto | morto |

## Estabilidade (todas as execuções)

| Rodada | Execução | Mortos | Score | Mutantes mortos | Falha fora do alvo |
| --- | --- | ---: | ---: | --- | --- |
| antes | final | 3 | 18,75% | 1,3,13 | — |
| depois | final | 13 | 81,25% | 0,1,2,3,4,5,6,7,9,10,13,14,15 | — |
| proposta | final | 16 | 100,00% | 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15 | — |
| antes | primeira versão execucao1 | 4 | 25,00% | 1,3,11,13 | mutante 11: quadratic_inline_masking[2] should pass |
| antes | primeira versão execucao2 | 3 | 18,75% | 1,3,13 | — |
| antes | primeira versão execucao3 | 3 | 18,75% | 1,3,13 | — |
| depois | primeira versão | 13 | 81,25% | 0,1,2,3,4,5,6,7,9,10,13,14,15 | — |
| proposta | primeira versão | 16 | 100,00% | 0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15 | — |
