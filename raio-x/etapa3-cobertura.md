# Etapa 3 — Cobertura de Testes (C0 e C1)

Projeto: marked, branch `trabalho-v18.2.1`. Código medido: `src/`, `test/`, `bin/`, `package.json` e
`esbuild.config.js` idênticos ao commit `73d5116d` (`chore(release): 18.2.1`, pacote `marked@18.2.1`);
conferido com `git diff --stat 73d5116d HEAD -- src test bin esbuild.config.js package.json` (saída vazia).
Ambiente: Windows 11, Node `v22.18.0`.

**Resultado: C0 = 95,69% (1509 de 1577 comandos) e C1 = 91,68% (1157 de 1262 resultados de decisão).**

Como reproduzir (na raiz do repositório, leva cerca de 30 s):

```bash
npm ci
node raio-x/scripts/etapa3-cobertura.mjs
```

O script roda os testes, mede, gera todos os arquivos de `evidencias/etapa3/` e devolve `lib/` ao
build oficial no final. Rodado três vezes, gerou as mesmas tabelas byte a byte.

## 1. O que é medido

| Critério | Definição usada | Unidade contada |
|---|---|---|
| **C0** (cobertura de comandos) | comandos executados pelo menos 1 vez ÷ comandos executáveis | cada comando do TypeScript que existe no JavaScript gerado: expressão, declaração de variável, `return`, `if`, `for`/`for-of`/`for-in`, `while`, `do`, `switch`, `throw`, `try`, `break`, `continue` e campo de classe com valor inicial |
| **C1** (cobertura de decisões/ramos) | resultados de decisão executados pelo menos 1 vez ÷ resultados possíveis | cada decisão tem 2 resultados (verdadeiro/falso); `switch` tem 1 resultado por grupo de `case` |

O que **não** entra como comando: `import`/`export { }`, `interface`, `type`, declarações `declare`,
assinaturas de sobrecarga, comentários e linhas em branco. Esses trechos somem no JavaScript gerado e não
podem ser executados. Por isso `src/Tokens.ts` e `src/MarkedOptions.ts` (só tipos) ficam fora da tabela.

Decisões contadas para o C1 e como cada resultado é medido:

| Decisão | Resultado 1 | Resultado 2 |
|---|---|---|
| `if` | ramo verdadeiro executou | ramo falso executou (o `else` ou, sem `else`, o `if` foi avaliado mais vezes do que o ramo verdadeiro) |
| `a ? b : c` | `b` executou | `c` executou |
| `&&`, `\|\|`, `??` (e `&&=`, `\|\|=`, `??=`) | o lado direito foi avaliado | houve curto-circuito (a expressão foi avaliada mais vezes do que o lado direito) |
| `for`, `for-of`, `for-in`, `while` | entrou no corpo | saiu do laço (aproximação: conta como coberto sempre que o laço é alcançado, ver seção 6) |
| `do ... while` | repetiu (corpo executou mais vezes do que o laço foi alcançado) | saiu do laço |
| `switch` | 1 resultado por grupo de `case` com código; sem `default`, mais 1 para "nenhum case" | |
| `try/catch` | executou o `try` | entrou no `catch` |

Os operadores `&&`, `||` e `??` entram no C1 porque cada um é um desvio real de execução. A ferramenta
Istanbul faz o mesmo. A tabela "C1 por tipo de decisão" (seção 3.3) separa os números, para quem quiser
calcular o C1 só com `if`/`switch`/laços.

## 2. Como a medição foi feita

1. **Bundle de medição.** Os testes importam `lib/marked.esm.js` (gerado), não `src/`. O build oficial é
   **minificado**, e a minificação reescreve `if/else` como `?:` e `&&`, o que embaralha o mapeamento de
   ramos de volta para `src/`. O script gera então um bundle igual ao oficial (mesma entrada, `bundle`, ESM,
   `sourcemap`), mas com `minify: false`. No final, roda `node esbuild.config.js` para restaurar o build
   oficial. `lib/` está no `.gitignore`, então nada disso vai para o Git.
2. **Execução.** Uma única execução do `node --test` com `test/run-spec-tests.js` e todos os
   `test/unit/*.test.js` (o que `test:specs` + `test:unit` rodam), com `NODE_V8_COVERAGE` ligado. Assim
   **cada** processo Node grava a contagem de execução de cada bloco de código: o runner, um processo por
   arquivo de teste e os processos do CLI que o `bin.test.js` sobe. Foram 23 processos que carregaram o
   bundle, e as contagens foram somadas. Comando exato (também em `evidencias/etapa3/resumo.json`):

   ```bash
   NODE_V8_COVERAGE=<pasta temporária> NODE_OPTIONS=--enable-source-maps node --test \
     --experimental-test-coverage \
     --test-reporter=spec --test-reporter-destination=raio-x/evidencias/etapa3/execucao-testes.log \
     --test-reporter=lcov --test-reporter-destination=raio-x/evidencias/etapa3/node-coverage.lcov \
     test/run-spec-tests.js test/unit/Hooks.test.js test/unit/Lexer.test.js test/unit/Parser.test.js \
     test/unit/bin.test.js test/unit/instance.test.js test/unit/marked.test.js
   ```

   Resultado dos testes: 2285 testes, **2284 aprovados, 0 falhas**, 1 pulado (o teste de symlink do
   `bin.test.js`, que o próprio marked pula no Windows com `skip: process.platform === 'win32'`).
3. **Comandos e decisões.** O script lê cada arquivo de `src/` com o compilador do TypeScript (`typescript`
   já é dependência de desenvolvimento do projeto) e encontra todos os comandos e decisões da seção 1.
4. **Contagem de cada item.** O sourcemap do bundle é decodificado (formato Source Map v3, sem bibliotecas
   extras). Cada comando ou ramo de `src/` é localizado no bundle, e a contagem é a do V8 naquele ponto:
   a do menor bloco que o contém.
5. **Conferência de cada posição.** O V8 conta por intervalos de caracteres, então errar a posição por
   **1 caractere** muda o resultado. Exemplo real: em `if (src.charCodeAt(0) !== 92) return;`
   (`Tokenizer.ts:840`), o sourcemap do esbuild aponta o `return` para o espaço antes dele, que fica fora do
   intervalo do ramo verdadeiro. Por isso o script confere o texto do bundle em cada posição, pulando
   espaços quando preciso. Das 3026 posições consultadas: 1113 bateram direto com o mapeamento, 1856 depois
   de pular espaços, 57 por diferença de colunas a partir do mapeamento anterior (com 8 caracteres
   conferidos) e **0 ficaram sem conferência**.

## 3. Resultados

![Cobertura C0 e C1 por arquivo](evidencias/etapa3/cobertura.svg)

### 3.1 Por arquivo de `src/`

| Arquivo | Comandos (cob./total) | **C0** | Decisões | Resultados (cob./total) | **C1** | Métodos executados |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `src/Hooks.ts` | 9/9 | **100,00%** | 3 | 5/6 | **83,33%** | 7/7 |
| `src/Instance.ts` | 186/200 | **93,00%** | 85 | 152/171 | **88,89%** | 10/10 |
| `src/Lexer.ts` | 335/352 | **95,17%** | 120 | 219/240 | **91,25%** | 12/14 |
| `src/Parser.ts` | 82/92 | **89,13%** | 18 | 49/57 | **85,96%** | 3/3 |
| `src/Renderer.ts` | 70/72 | **97,22%** | 27 | 49/54 | **90,74%** | 23/23 |
| `src/TextRenderer.ts` | 8/10 | **80,00%** | 5 | 5/10 | **50,00%** | 8/10 |
| `src/Tokenizer.ts` | 567/583 | **97,26%** | 294 | 557/588 | **94,73%** | 30/30 |
| `src/defaults.ts` | 3/3 | **100,00%** | 0 | 0/0 | **—** | 2/2 |
| `src/helpers.ts` | 118/124 | **95,16%** | 62 | 112/124 | **90,32%** | 15/15 |
| `src/marked.ts` | 33/33 | **100,00%** | 0 | 0/0 | **—** | 2/2 |
| `src/rules.ts` | 98/99 | **98,99%** | 6 | 9/12 | **75,00%** | 7/7 |
| **TOTAL** | 1509/1577 | **95,69%** | 620 | 1157/1262 | **91,68%** | 119/123 |

"—" = o arquivo não tem nenhuma decisão. "Métodos executados" = métodos/funções nomeados cujo corpo rodou
pelo menos 1 vez. Detalhe por método: `evidencias/etapa3/cobertura-por-metodo.tsv`. Cada comando e
resultado não coberto, com linha e trecho de código: `evidencias/etapa3/nao-cobertos.tsv`.

### 3.2 Leitura dos números

- **O núcleo do parsing é muito bem coberto.** `Tokenizer.ts` (97,26% / 94,73%) e `Lexer.ts` (95,17% /
  91,25%) concentram 935 dos 1577 comandos. Isso bate com a pirâmide da Etapa 2: os 1653 casos de
  `test/specs` passam pelo pipeline inteiro e exercitam quase todos os caminhos de tokenização.
- **O que sobra descoberto é quase sempre caminho de erro ou de opção pouco usada**, não caminho de parsing:
  - `throw` para nome de renderer/tokenizer/hook inexistente em `marked.use()` (`Instance.ts:180`, `204`,
    `231`);
  - modo `silent` e modo `async` dentro de `Marked.onError` (`Instance.ts:384`);
  - "Token with ... type was not found", nos dois `default` do `switch` do `Parser` (`Parser.ts:113`, `194`);
  - `_Lexer.infiniteLoopError`, uma proteção que nunca deveria disparar, e o getter estático
    `_Lexer.rules`: são os 2 métodos do `Lexer` nunca executados;
  - `_TextRenderer.html` e `_TextRenderer.checkbox`: os 2 métodos do `TextRenderer` nunca executados.
- **C0 alto não garante C1 alto.** `_Tokenizer.paragraph` tem C0 = 100% e C1 = 50%. Todos os comandos rodam,
  mas o `if (cap)` nunca foi falso e o ramo "texto termina com `\n`" do `?:` nunca rodou. O mesmo acontece
  em `Hooks.ts` (100% / 83,33%). Esse é o argumento para o Bônus (teste de mutação): mutantes nesses ramos
  sobrevivem mesmo com C0 perfeito.

### 3.3 C1 por tipo de decisão

| Tipo | Resultados cobertos/total | C1 |
| --- | ---: | ---: |
| `if` | 572/628 | 91,08% |
| `&&` | 164/184 | 89,13% |
| `\|\|` | 147/152 | 96,71% |
| `?:` | 134/148 | 90,54% |
| `for` | 34/34 | 100,00% |
| `while` | 34/34 | 100,00% |
| `switch` | 26/28 | 92,86% |
| `for-of` | 24/24 | 100,00% |
| `??` | 11/16 | 68,75% |
| `for-in` | 6/6 | 100,00% |
| `try/catch` | 3/6 | 50,00% |
| `do-while` | 2/2 | 100,00% |

## 4. Por que não usar direto o relatório do Node

O `node --test --experimental-test-coverage` já imprime uma tabela de cobertura, guardada em
`evidencias/etapa3/node-coverage.lcov` (e no fim de `execucao-testes.log`). Ela **não** foi usada como
resultado, porque mede outra coisa e erra em pontos verificáveis:

| Arquivo | Linhas (Node) | Ramos (Node) | Funções (Node) | C0 (este relatório) | C1 (este relatório) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `src/defaults.ts` | 76,00% | 100,00% | 100,00% | 100,00% | — |
| `src/helpers.ts` | 80,49% | 93,14% | 100,00% | 95,16% | 90,32% |
| `src/Hooks.ts` | 91,30% | 100,00% | 100,00% | 100,00% | 83,33% |
| `src/Instance.ts` | 89,85% | 93,53% | 100,00% | 93,00% | 88,89% |
| `src/Lexer.ts` | 94,06% | 97,12% | 90,00% | 95,17% | 91,25% |
| `src/marked.ts` | 39,16% | 100,00% | 100,00% | 100,00% | — |
| `src/Parser.ts` | 87,86% | 95,83% | 100,00% | 89,13% | 85,96% |
| `src/Renderer.ts` | 91,63% | 93,44% | 100,00% | 97,22% | 90,74% |
| `src/rules.ts` | 16,54% | 87,50% | 100,00% | 98,99% | 75,00% |
| `src/TextRenderer.ts` | 78,00% | 64,29% | 80,00% | 80,00% | 50,00% |
| `src/Tokenizer.ts` | 96,68% | 98,93% | 100,00% | 97,26% | 94,73% |

1. **Conta linhas, não comandos.** Linhas de `import` e de tipos aparecem como "não executadas" (ex.:
   `Hooks.ts` linhas 1–5), e comentários aparecem como "executados".
2. **Perde o código de nível de módulo.** `rules.ts` é praticamente todo código que roda uma vez quando o
   módulo é carregado, e o Node mostra **16,54%**. O mesmo ocorre em `marked.ts` (39,16%).
3. **Conta cada função como um "ramo".** No lcov, cada função gera uma entrada `BRDA`, o que infla o "Ramos".
4. **Marca como executadas linhas que o V8 registra com contagem 0.** O Node atribui a uma linha a contagem
   do bloco que a contém. Foram 13 linhas nessa situação, e todas foram conferidas nos intervalos brutos
   do V8 (contagem 0 em todas):
   `helpers.ts:297`, `310`; `Instance.ts:180`, `204`, `231`; `Tokenizer.ts:661`, `900`, `906`, `1029`,
   `1033`, `1141`, `1148`, `1164`. Exemplo: em `Instance.ts:180`
   (`throw new Error(\`renderer '${prop}' does not exist\`)`), o Node mostra 31 execuções, mas o intervalo
   do V8 para esse bloco tem contagem 0, e nenhum teste de `test/unit` verifica essa mensagem.
5. **Varia entre execuções.** A mesma linha `Tokenizer.ts:841` apareceu com 146363 execuções numa rodada e
   5 em outra, e o "Linhas" de `helpers.ts` oscilou entre 80,49% e 80,79%. As tabelas deste relatório
   saíram idênticas nas três execuções.

## 5. Métodos com menor cobertura (entrega para o Yuri Mauriz, Etapa 7)

Critério: métodos/funções com **pelo menos 4 resultados de decisão** (2 ou mais decisões), para descartar
métodos triviais, ordenados do menor C1 para o maior. Em caso de empate, vem primeiro o que tem mais
resultados descobertos. "Chamadas" = quantas vezes o corpo do método rodou em toda a suíte.

| # | Método | Arquivo:linha | Chamadas | C0 | C1 | Resultados descobertos |
| ---: | --- | --- | ---: | ---: | ---: | ---: |
| 1 | `Marked.onError` | `src/Instance.ts:384` | 1809 | 50,00% | 33,33% | 4 |
| 2 | `cachedLastPossibleEmStrongCloserIndex` | `src/helpers.ts:292` | 10003 | 75,00% | 50,00% | 2 |
| 3 | `cachedLastPossibleDelCloserIndex` | `src/helpers.ts:305` | 4165 | 75,00% | 50,00% | 2 |
| 4 | `_Tokenizer.paragraph` | `src/Tokenizer.ts:812` | 2217 | 100,00% | 50,00% | 2 |
| 5 | `_Renderer.image` | `src/Renderer.ts:180` | 74 | 90,91% | 66,67% | 2 |
| 6 | `isLabelEndInsideToken` | `src/Tokenizer.ts:109` | 190692 | 66,67% | 72,22% | 5 |
| 7 | `_Lexer.linkInText` | `src/Lexer.ts:337` | 60 | 86,67% | 72,22% | 5 |
| 8 | `rtrim` | `src/helpers.ts:111` | 27378 | 83,33% | 75,00% | 3 |
| 9 | `endEmStrongDelCloserScan` | `src/helpers.ts:276` | 1096 | 83,33% | 75,00% | 1 |
| 10 | `_Tokenizer.inlineText` | `src/Tokenizer.ts:1252` | 732262 | 100,00% | 75,00% | 1 |
| 11 | `_Renderer.code` | `src/Renderer.ts:25` | 392 | 100,00% | 80,00% | 2 |
| 12 | `_Renderer.link` | `src/Renderer.ts:161` | 126577 | 90,00% | 83,33% | 1 |
| 13 | `trimTrailingBlankLines` | `src/helpers.ts:135` | 387 | 100,00% | 83,33% | 1 |
| 14 | `_Parser.parseInline` | `src/Parser.ts:35` | 23 | 87,80% | 84,62% | 4 |
| 15 | `_Parser.parse` | `src/Parser.ts:27` | 1772 | 88,64% | 85,19% | 4 |

Observação sobre `Marked.onError`: ele é uma fábrica. Roda a cada `parse` e devolve a função `(e) => {...}`
que trata o erro. Como essa função é anônima, os comandos e decisões dela contam dentro de `onError`. As
1809 "chamadas" são criações do tratador, não erros. Os erros que de fato ocorrem nos testes caem só no
caminho `throw e` (sem `silent`, síncrono). Os testes de `instance.test.js` usam `silent: true`, mas não
provocam erro.

Métodos **nunca executados** (ficam fora do ranking por terem menos de 4 resultados de decisão):
`_Lexer.infiniteLoopError` (`Lexer.ts:699`), `_Lexer.get rules` (`Lexer.ts:75`), `_TextRenderer.html`
(`TextRenderer.ts:27`) e `_TextRenderer.checkbox` (`TextRenderer.ts:47`).

O que falta em cada um dos candidatos mais fortes. As linhas exatas estão em `nao-cobertos.tsv`
(filtrar pela coluna `metodo`):

| Candidato | O que nenhum teste exercita hoje | Tipo de teste que cobriria |
|---|---|---|
| `Marked.onError` (`Instance.ts:384`) | erro com `silent: true` (devolve o HTML do erro) e erro com `async: true` (devolve `Promise.resolve`/`Promise.reject`) | `test/unit/*.test.js`: `marked.parse(entrada inválida, { silent: true })` e a versão `async` |
| `_Parser.parse` / `_Parser.parseInline` (`Parser.ts:27`, `35`) | token de tipo desconhecido (`default` do `switch`: `console.error` + `''` com `silent`, `throw` sem `silent`) e extensão de renderer que devolve `undefined` (`ret ?? ''`) | `test/unit/Parser.test.js`: tokens montados à mão, como os testes que já existem |
| `isLabelEndInsideToken` (`Tokenizer.ts:109`) | rótulo de link com `\` escapado e com código em crase dentro de `[...]` | spec `.md`/`.html` em `test/specs/new/` |
| `_TextRenderer` (`TextRenderer.ts`) | `html`, `checkbox` e o ramo "sem `tokens`" de `strong`/`em`/`del`/`link`/`image` | unidade com `new _TextRenderer()` ou via `marked.parseInline` com renderer de texto |

Sugestão para a Etapa 7 e o Bônus (Stryker): `Marked.onError` ou o par `_Parser.parse`/`parseInline`. Os dois
têm ramos inteiros sem teste, podem ser testados em processo sem I/O e ficam em arquivos pequenos (bom para
o tempo de execução do Stryker). A escolha final é do Yuri Mauriz, que precisa avisar o Yuri Moreira.

Para medir o "depois" da Etapa 7, basta rodar o mesmo comando (`node raio-x/scripts/etapa3-cobertura.mjs`)
com os novos testes no lugar. As tabelas são regeneradas na mesma estrutura.

## 6. Limitações e decisões que o grupo precisa saber explicar

- **"Sair do laço" é uma aproximação.** O V8 não tem um contador separado para a condição falsa de um
  laço. Esse resultado conta como coberto sempre que o laço é alcançado. Por isso todos os laços aparecem
  com 100%. Os ramos "entrou no corpo" são medidos de verdade.
- **`switch` sem `default`.** O resultado "nenhum case" é calculado como execuções do `switch` menos a soma
  dos `case`. Com fall-through (um `case` caindo no próximo sem `break`), essa conta pode subestimar. Os 3
  `switch` de `src/` têm `default`, então isso não afetou o resultado.
- **Não contados como decisão:** encadeamento opcional (`a?.b`) e valor padrão de parâmetro (`x = 1`). O V8
  não registra um ramo separado para eles, e o livro também não os trata como decisão.
- **Escopo dos testes:** `test:specs` + `test:unit`, como pede a tarefa. `test/cjs-test.cjs` e
  `test/umd-test.js` ficaram de fora: cada um só faz um `parse('# test')`, e o `umd` usa outro arquivo
  (`lib/marked.umd.js`).
- **Tempo nos testes de ReDoS.** Os testes de `test/specs/redos` têm limite de 1 s. Com a contagem por bloco
  do V8 ligada, o código fica mais lento, e em algumas rodadas `quadratic_inline_masking[2]` estourou o tempo
  (de 1,003 s a 1,295 s) **com a saída correta**. O script só tolera essa falha ("took too long"), registra
  o nome em `resumo.json` (`falhasSoPorTempoComCobertura`) e aborta com qualquer outra. Na execução que
  gerou estas tabelas, não houve falha.
- **Ambiente.** A Etapa 2 registrou Node `v24.14.0`; esta medição usou `v22.18.0`. A cobertura depende do
  código e dos testes, não da versão do Node, mas o ambiente fica registrado para quem for reproduzir.
- **"Chamadas"** é a contagem do 1º comando do corpo do método (ou da expressão, em `x => expr`).

## 7. Arquivos gerados (`raio-x/evidencias/etapa3/`)

| Arquivo | Conteúdo |
|---|---|
| `cobertura-por-arquivo.tsv` | tabela da seção 3.1 |
| `cobertura-por-metodo.tsv` | C0 e C1 de cada um dos métodos/funções (mais o código de nível de módulo de cada arquivo) |
| `nao-cobertos.tsv` | cada comando (C0) e resultado de decisão (C1) não executado, com arquivo, linha, método e trecho |
| `cobertura.svg` | gráfico da seção 3 |
| `tabelas.md` | as tabelas em Markdown, geradas pelo script |
| `resumo.json` | totais, comando exato, contagem dos testes, estatística de mapeamento e ranking |
| `execucao-testes.log` | saída completa do `node --test` (prova de que a suíte passou) |
| `node-coverage.lcov` | relatório do próprio Node, guardado só para a comparação da seção 4 |

Script: [`raio-x/scripts/etapa3-cobertura.mjs`](scripts/etapa3-cobertura.mjs).
