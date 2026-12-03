# Etapa 5 — Leitura Qualitativa dos Testes (`marked` v18.2.1, commit `73d5116d`)

**Repositório:** `marked` (v18.2.1, commit `73d5116d`, branch `trabalho-v18.2.1`)
**Stack de testes:** `node:test`, `node:assert` e `@markedjs/testutils` (Node.js `>= 20`, sem frameworks externos de mocking).

> **Nota de revisão.** A primeira versão desta etapa (commit `cfc831d0`) foi feita sobre o commit `dd9fbbe8`
> (v18.3.0), que tem 19 commits a mais que a versão do grupo. Esta revisão refaz a análise sobre a v18.2.1:
> - 5 testes da amostra não existiam na v18.2.1 e foram trocados por testes do **mesmo arquivo e do mesmo
>   perfil**: T01, T04, T05, T13 e T18;
> - todas as contagens e números de linha foram refeitos sobre a v18.2.1;
> - os exemplos de *Timely* passaram a usar commits que existem na v18.2.1;
> - os casos de especificação (T16–T18) passaram a contar **2 verificações**, porque o runner também reprova
>   o caso se o `parse` levar 1 s ou mais (seção 2.2, T18).

---

## 1. Critério de Amostragem Estratificada

### 1.1 Universo de Testes Analisado
O repositório organiza sua suíte automatizada em dois grandes eixos executados pelo runner nativo `node:test` com asserções de `node:assert` e utilitários de comparação HTML de `@markedjs/testutils`:

1. **Testes de Unidade e CLI (`test/unit/`):** 6 arquivos de teste imperativos, totalizando **235 blocos `it()`** no código-fonte (**254 casos executados**, contando os laços `for` parametrizados) e 1 arquivo auxiliar (`test/unit/utils.js`, contendo apenas o helper assíncrono `timeout(ms = 1)`):
   - `test/unit/Lexer.test.js`: 74 blocos `it()` (74 casos).
   - `test/unit/marked.test.js`: 63 blocos `it()` (79 casos executados).
   - `test/unit/bin.test.js`: 33 blocos `it()` (34 casos executados).
   - `test/unit/Hooks.test.js`: 33 blocos `it()` (33 casos).
   - `test/unit/Parser.test.js`: 23 blocos `it()` (23 casos).
   - `test/unit/instance.test.js`: 9 blocos `it()` (11 casos executados).
2. **Testes de Especificação (`test/specs/`):** **1.653 casos** orientados a dados (*data-driven*), executados uniformemente por `test/run-spec-tests.js`:
   - `commonmark/` (`test/specs/commonmark/commonmark.0.31.2.json`): 652 exemplos.
   - `gfm/` (`test/specs/gfm/gfm.0.29.json` + `commonmark.0.31.2.json` com `gfm: true`): 680 exemplos (28 extensões GFM + 652 base).
   - `new/`: 254 pares `.md`/`.html` (regressões e casos com `renderExact: true`).
   - `original/`: 22 pares `.md`/`.html` legados sob modo `pedantic: true` (ex.: `test/specs/original/amps_and_angles_encoding.md`).
   - `redos/`: 45 casos de prevenção a backtracking/complexidade quadrática (37 casos em 25 arquivos `.cjs` + 8 pares `.md`/`.html`).

Os totais batem com as Etapas 1 e 2: 254 casos em `test/unit` (`raio-x/evidencias/etapa1/test-unit.log`) e 1.653 casos em `test/specs` (`raio-x/etapa2-piramide.md`, seção 2.2). Os comandos que geram cada número estão na seção 5.

### 1.2 Justificativa Metodológica da Amostragem Estratificada
Em razão do elevado volume total de casos (>1.900 execuções), adotou-se a **amostragem estratificada proporcional com alocação qualitativa** de **18 testes**. Essa estratégia evita o viés de seleção que ocorreria ao inspecionar apenas um módulo (por exemplo, somente o `Lexer` ou somente os testes de conformidade CommonMark) e garante representatividade estrutural das duas naturezas distintas da suíte:

- **Sobreamostragem intencional dos testes de unidade (15 de 18 testes):** os arquivos de `test/unit/*.test.js` são **imperativos e altamente heterogêneos** — exercitam tokenização, AST, renderização, hooks assíncronos/concorrência, isolamento de instâncias, extensões e I/O de linha de comando. A distribuição acompanha o tamanho de cada arquivo: **3 testes** para cada um dos três maiores arquivos (`Lexer.test.js`, `marked.test.js`, `bin.test.js`) e **2 testes** para cada um dos três menores (`Hooks.test.js`, `Parser.test.js`, `instance.test.js`).
- **Representação por estrato dos testes de especificação (3 de 18 testes):** embora `test/specs/` concentre a maior quantidade numérica de casos, eles são **homogêneos e orientados a dados**, executados pelo mesmo harness (`test/run-spec-tests.js` + `@markedjs/testutils`). Assim, selecionar 1 caso de `commonmark/`, 1 de `gfm/` e 1 de `redos/` captura os três pilares críticos das especificações (conformidade normativa base, extensões GFM e resistência algorítmica a ReDoS).

### 1.3 Relação dos 18 Testes Selecionados

| ID | Estrato / Arquivo | Nome / Descrição do Caso de Teste | Linhas |
| :--- | :--- | :--- | :---: |
| **T01** | `test/unit/Lexer.test.js` | `Lexer > list > does not parse setext heading text as a task checkbox` | L1370–1407 |
| **T02** | `test/unit/Lexer.test.js` | `Lexer > inline > inlineTokens > escaped punctuation inside emphasis` | L1733–1766 |
| **T03** | `test/unit/Lexer.test.js` | `Lexer > multiple instances > should produce identical tokens when multiple Lexer instances lex the same input (issue #3854)` | L2274–2285 |
| **T04** | `test/unit/Parser.test.js` | `Parser > inline > image` | L398–417 |
| **T05** | `test/unit/Parser.test.js` | `Parser > block > table` | L71–125 |
| **T06** | `test/unit/Hooks.test.js` | `Hooks > should process all hooks in reverse` | L171–213 |
| **T07** | `test/unit/Hooks.test.js` | `Hooks > should pass correct block to provideLexer for concurrent async parse and parseInline` | L415–435 |
| **T08** | `test/unit/instance.test.js` | `Marked > should preserve a numeric renderer result through a custom parser after falling back` | L31–50 |
| **T09** | `test/unit/instance.test.js` | `Marked > use class objects > allow new Hooks()` | L160–170 |
| **T10** | `test/unit/marked.test.js` | `marked unit > changeDefaults > should change global defaults` | L48–53 |
| **T11** | `test/unit/marked.test.js` | `marked unit > inlineLexer > should send html to renderer.html` | L57–64 |
| **T12** | `test/unit/marked.test.js` | `marked unit > use extension > should use renderer` | L980–994 |
| **T13** | `test/unit/bin.test.js` | `bin/marked > output > writes all output before exiting when stdout is piped` | L107–123 |
| **T14** | `test/unit/bin.test.js` | `bin/marked > output > does not follow an existing dangling symlink with --no-clobber` | L125–140 |
| **T15** | `test/unit/bin.test.js` | `bin/marked > config > -c` | L223–226 |
| **T16** | `test/specs/commonmark/commonmark.0.31.2.json` | `CommonMark 0.31.2 > Backslash escapes (Example 14)` | L106–113 |
| **T17** | `test/specs/gfm/gfm.0.29.json` | `GFM 0.29 > [extension] Tables (Example 200)` | L14–19 |
| **T18** | `test/specs/redos/quadratic_inline_masking.cjs` | `ReDoS > quadratic_inline_masking[2]` (3º caso do arquivo) | L10–13 |

Os números de linha foram extraídos com o compilador do TypeScript (início e fim de cada chamada `it(...)`), não contados à mão.

---

## 2. Ficha de Análise Individual (18 Testes) e Princípios FIRST

> **Observação sobre helpers de asserção e `test/unit/utils.js`:** O arquivo `test/unit/utils.js` possui apenas 5 linhas e exporta exclusivamente `timeout(ms = 1)` (atraso assíncrono baseado em `setTimeout`), **não executando nenhuma asserção**. Os helpers que encapsulam asserções são locais a cada arquivo de teste: `expectTokens` (L5–18, 1 `assert.deepEqual` na L17) e `expectInlineTokens` (L20–26, 1 `assert.deepEqual` na L25) em `Lexer.test.js`, `expectHtml` em `Parser.test.js` (L6–11, 1 `assert.ok` na L10), `testInput` em `bin.test.js` (L51–71, 3 asserções nas L67–69: 1 `assert.ok` + 2 `assert.strictEqual`) e `runTests` de `@markedjs/testutils` nos testes de especificação (**2 verificações por caso**: a comparação do HTML e o limite de tempo de 1 s do `parse`; ver T18). Todas essas asserções indiretas foram contabilizadas abaixo.

### 2.1 Tabela Consolidada (Amostra de 18 Testes)

| ID | Arquivo + Teste | Asserções | **F** | **I** | **R** | **S** | **T** | Principal Achado / Fragilidade |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **T01** | `Lexer.test.js` — `does not parse setext heading text as a task checkbox` | **1** | Sim | Sim | Sim | Sim | Sim | Regressão de um caso de borda (setext + checkbox); commit `2608e810` (#3960). |
| **T02** | `Lexer.test.js` — `escaped punctuation inside emphasis` | **2** | Sim | Sim | Sim | Sim | Sim | 2× helper `expectInlineTokens` (`assert.deepEqual`). |
| **T03** | `Lexer.test.js` — `should produce identical tokens... (issue #3854)` | **1** | Sim | Sim | Sim | Sim | Sim | Regressão explícita de isolamento entre instâncias. |
| **T04** | `Parser.test.js` — `image` | **1** | Sim | Sim | Sim | Sim | Sim | Unidade pura: tokens montados à mão, só o `Parser` é exercitado. |
| **T05** | `Parser.test.js` — `table` | **1** | Sim | Sim | Sim | Sim | Sim | Token de tabela completo (alinhamento, cabeçalho e linhas) escrito à mão. |
| **T06** | `Hooks.test.js` — `should process all hooks in reverse` | **2** | Sim* | Sim | Sim | Sim | Sim | *Usa `timeout(1)` de `utils.js` (atraso mínimo de timer). |
| **T07** | `Hooks.test.js` — `should pass correct block to provideLexer for concurrent async...` | **1** | Sim* | Sim | Sim | Sim | Sim | Ordena array (`.sort()`) para determinismo sob `Promise.all`. |
| **T08** | `instance.test.js` — `should preserve a numeric renderer result... after falling back` | **2** | Sim | Sim | Sim | Sim | Sim | Testa valor falsy `0` e fallback; commit `e43ceef4` (#4162). |
| **T09** | `instance.test.js` — `allow new Hooks()` | **2** | Sim | **Parcial** | Sim | Sim | Sim | Muta singleton global `marked` sem `afterEach` de limpeza. |
| **T10** | `marked.test.js` — `should change global defaults` | **2** | Sim | **Frágil** | Sim | Sim | Sim | Vaza chave `defaults.test = true` que `setOptions(getDefaults())` não apaga. |
| **T11** | `marked.test.js` — `should send html to renderer.html` | **1** | Sim | Sim | Sim | Sim | Sim | Usa `mock.method` nativo do `node:test`. |
| **T12** | `marked.test.js` — `should use renderer` | **2** | Sim | Sim | Sim | Sim | Sim | Combina verificação de interação (`mock.calls`) e estado (HTML). |
| **T13** | `bin.test.js` — `writes all output before exiting when stdout is piped` | **2** | **Frágil** | Sim | Sim | Sim | Sim | Subprocesso Node + arquivo temporário de 2 MiB (lento). |
| **T14** | `bin.test.js` — `does not follow an existing dangling symlink with --no-clobber` | **4** | **Parcial** | Sim | **Frágil** | Sim | Sim | I/O em disco e `{ skip: process.platform === 'win32' }`. |
| **T15** | `bin.test.js` — `config > -c` | **3** | Sim | **Frágil** | Sim | Sim | Sim | Muta singleton `marked` (`breaks: true`) in-process sem reset. |
| **T16** | `commonmark.0.31.2.json` — `Backslash escapes (Example 14)` | **2** | Sim | Sim | Sim | Sim | Sim | Instância nova `new Marked(options)` por caso. |
| **T17** | `gfm.0.29.json` — `[extension] Tables (Example 200)` | **2** | Sim | Sim | Sim | Sim | Sim | Valida pipes escapados em tabela GFM sob `gfm: true`. |
| **T18** | `quadratic_inline_masking.cjs` — `quadratic_inline_masking[2]` | **2** | **Parcial** | Sim | **Parcial** | Sim | Sim | 100 mil links de referência; limite de 1 s no `parse` depende da máquina. |

*Totais da amostra: **33 asserções** distribuídas em 18 testes (**média de 1,83 asserção por teste**), demonstrando testes granulares e bem focados.*

### 2.2 Detalhamento Individual das Fichas

- **T01 — `test/unit/Lexer.test.js` (`does not parse setext heading text as a task checkbox`, L1370–1407):**
  - *O que verifica:* Garante que `- [x] title\n  ---` vira um item de lista cujo conteúdo é um **título setext** (`heading` de profundidade 2 com texto `[x] title`), e não um item de tarefa (`task: false`). É um caso de borda em que duas regras do GFM (checkbox de tarefa e título setext) disputam o mesmo texto.
  - *Asserções (1):* 1 chamada ao helper `expectTokens` (L5–18), que executa `assert.deepEqual(actual, expected)` (L17) sobre a árvore de tokens inteira.
  - *FIRST:* Atende integralmente aos 5 princípios. Rápido (em memória), instância nova de `Lexer` a cada chamada do helper, determinístico e autovalidável. *Timely:* adicionado no mesmo commit da correção em `src/Tokenizer.ts` (`2608e810`, PR #3960).

- **T02 — `test/unit/Lexer.test.js` (`escaped punctuation inside emphasis`, L1733–1766):**
  - *O que verifica:* Valida a geração exata de tokens inline (`strong`, `em`, `text`, `escape`) para caracteres de pontuação escapados dentro e após delimitadores de ênfase (`**strong text\[**\]` e `_em\<pha\>sis_`).
  - *Asserções (2):* 2 chamadas ao helper `expectInlineTokens` (L20–26), cada qual executando `assert.deepEqual(outTokens, tokens)` (L25).
  - *FIRST:* Plena conformidade nos 5 critérios (execução pura em memória com nova instância de `Lexer` a cada chamada do helper).

- **T03 — `test/unit/Lexer.test.js` (`should produce identical tokens when multiple Lexer instances lex the same input (issue #3854)`, L2274–2285):**
  - *O que verifica:* Garante ausência de corrupção de estado compartilhado (`_defaults.tokenizer.lexer`) quando duas instâncias distintas de `Lexer` tokenizam sequencialmente a mesma entrada `'Test'`.
  - *Asserções (1):* `assert.deepEqual(tokensA, tokensB)` (L2284).
  - *FIRST:* Plena conformidade nos 5 critérios; evidencia fortemente *Timely* ao referenciar diretamente a issue #3854 (correção no commit `f3a3ec05`, PR #3907).

- **T04 — `test/unit/Parser.test.js` (`image`, L398–417):**
  - *O que verifica:* Que um token `image` montado à mão (com `href`, `title` e o texto alternativo em `tokens`) é renderizado como `<img src="image.png" alt="image" title="title">` pelo `parseInline`.
  - *Asserções (1):* 1 chamada ao helper `expectHtml` (L6–11), que executa `assert.ok(await htmlIsEqual(html, actual), ...)` (L10) com uma mensagem de diferença (`firstDiff`) em caso de falha.
  - *FIRST:* Plena conformidade. É um teste de **unidade de verdade**: como os tokens são escritos à mão, o `Lexer` não participa, e uma falha aponta diretamente para o `Parser`/`Renderer`.

- **T05 — `test/unit/Parser.test.js` (`table`, L71–125):**
  - *O que verifica:* Que um token `table` completo (alinhamento `left`/`right`, uma linha de cabeçalho e uma linha de corpo, cada célula com seus próprios `tokens`) gera a tabela HTML com `<thead>`, `<tbody>` e os atributos `align` corretos.
  - *Asserções (1):* 1 chamada a `expectHtml` (`assert.ok` na L10). A comparação usa `htmlIsEqual`, que ignora diferenças de espaço em branco, por isso o HTML esperado pode ser escrito indentado.
  - *FIRST:* Plena conformidade nos 5 critérios. Observação: com 1 só asserção sobre o HTML inteiro, uma falha mostra apenas a primeira diferença (`firstDiff`), o que é suficiente aqui porque a entrada é pequena.

- **T06 — `test/unit/Hooks.test.js` (`should process all hooks in reverse`, L171–213):**
  - *O que verifica:* Valida a ordem reversa de execução de múltiplos hooks (`preprocess`, `processAllTokens`, `postprocess`) registrados em duas chamadas a `marked.use`, incluindo execução assíncrona e retorno de `Promise`.
  - *Asserções (2):* `assert.ok(promise instanceof Promise)` (L203) e `assert.strictEqual(html.trim(), ...)` (L205–212).
  - *FIRST:* Atende todos os critérios, com pequena observação em **Fast**: o uso de `await timeout()` (`test/unit/utils.js`) introduz atraso artificial mínimo de 1 ms (sujeito à granularidade do agendador do SO, ~1–15 ms no Windows). Isolamento garantido pelo `beforeEach` (L20) que instancia `marked = new Marked()`.

- **T07 — `test/unit/Hooks.test.js` (`should pass correct block to provideLexer for concurrent async parse and parseInline`, L415–435):**
  - *O que verifica:* Confirma inexistência de *race condition* ao executar `marked.parse` e `marked.parseInline` em paralelo (`Promise.all`) com hook assíncrono, garantindo entrega de `block=true` e `block=false` a `provideLexer`.
  - *Asserções (1):* `assert.deepStrictEqual(receivedBlocks.slice().sort(), [false, true])` (L434).
  - *FIRST:* Destaque positivo em **Repeatable**: a normalização com `.sort()` elimina qualquer dependência da ordem de resolução concorrente do event loop. Leve atraso de `timeout(1)` em **Fast**; introduzido no commit `6e96fa7b` (PR #3924).

- **T08 — `test/unit/instance.test.js` (`should preserve a numeric renderer result through a custom parser after falling back`, L31–50):**
  - *O que verifica:* Verifica que retornos numéricos de um `renderer.code` customizado — incluindo o valor *falsy* `0` — não são descartados por um `provideParser` customizado mesmo após fallback de um renderer anterior que retorna `false`.
  - *Asserções (2 por variante):* `assert.strictEqual(instance.parse('```\n```'), 0)` (L48) e `assert.strictEqual(instance.parse('```\nabc\n```'), 3)` (L49). O mesmo `it` roda em laço com e sem fallback (L30), por isso gera 2 casos.
  - *FIRST:* Plena conformidade; commit `e43ceef4` (PR #4162).

- **T09 — `test/unit/instance.test.js` (`allow new Hooks()`, L160–170):**
  - *O que verifica:* Confirma que uma instância da classe `Hooks` com método `preprocess` sobrescrito funciona igualmente em uma instância `new Marked()` e no singleton global `marked`.
  - *Asserções (2):* `assert.strictEqual` para `marked1.parse` (L168) e `marked.parse` (L169).
  - *FIRST:* **Fragilidade parcial em Independent:** o bloco `describe('use class objects')` define `beforeEach(() => marked.setOptions(marked.getDefaults()))` (L124), mas **não possui `afterEach`**. Como T09 muta o singleton global `marked.use({ hooks: newHooks })`, o estado global permanece sujo após o término do bloco (só não causa falha em cadeia porque T09 é o último teste do arquivo e o `node:test` isola arquivos em processos distintos).

- **T10 — `test/unit/marked.test.js` (`should change global defaults`, L48–53):**
  - *O que verifica:* Confirma que `setOptions({ test: true })` atualiza o singleton global `defaults` e que a alteração persiste em importação dinâmica subsequente do módulo ESM.
  - *Asserções (2):* `assert.ok(!defaults.test)` (L50) e `assert.ok((await import(...)).defaults.test)` (L52).
  - *FIRST:* **Fragilidade confirmada em Independent:** embora o `beforeEach` do arquivo (L8–11) execute `setOptions(getDefaults())`, a implementação em `src/Instance.ts` (L297–300) faz `{ ...this.defaults, ...opt }`. Como `_getDefaults()` contém apenas as chaves oficiais, **a propriedade extra `defaults.test = true` nunca é removida** no restante da execução do arquivo. Caso o teste seja executado duas vezes no mesmo processo, a asserção da L50 falhará.

- **T11 — `test/unit/marked.test.js` (`should send html to renderer.html`, L57–64):**
  - *O que verifica:* Valida que o lexer inline despacha uma tag HTML bruta (`<img ... />`) para o método `renderer.html` do renderizador fornecido.
  - *Asserções (1):* `assert.strictEqual(renderer.html.mock.calls[0].arguments[0].raw, ...)` (L63).
  - *FIRST:* Plena conformidade nos 5 princípios.

- **T12 — `test/unit/marked.test.js` (`should use renderer`, L980–994):**
  - *O que verifica:* Garante que um método `renderer.paragraph` registrado via `marked.use` é invocado com o token esperado (`raw: 'text'`) e tem seu retorno utilizado como saída HTML final.
  - *Asserções (2):* `assert.strictEqual` sobre `mock.calls[0].arguments[0].raw` (L992) e sobre `html` (L993).
  - *FIRST:* Plena conformidade nos 5 princípios. *(Nota qualitativa adicional no mesmo arquivo: o teste `'should merge extensions correctly'`, nas L843–854, não contém nenhuma asserção explícita — nem mesmo `assert.doesNotThrow` —, confiando apenas na ausência de exceção não tratada, o que reduz ligeiramente a clareza de autovalidação.)*

- **T13 — `test/unit/bin.test.js` (`writes all output before exiting when stdout is piped`, L107–123):**
  - *O que verifica:* Garante que a CLI escreve **toda** a saída em `stdout` redirecionado via pipe antes de encerrar o processo. A entrada é um arquivo de 2 MiB (`'markdown output '.repeat(131072)`) e a saída esperada é o parágrafo HTML completo.
  - *Asserções (2):* `assert.strictEqual(stdout, ...)` (L118) e `assert.strictEqual(stderr, '')` (L119).
  - *FIRST:* **Fragilidade em Fast:** por criar diretório/arquivo temporário em disco (`mkdtemp`/`writeFile`), inicializar um subprocesso real de Node.js (`execFileAsync`, com `maxBuffer` de 4 MiB) e trafegar 2 MiB em pipe, sua execução é ordens de grandeza mais lenta que testes unitários em memória (característica de teste de integração CLI). Atende bem a *Independent* (limpeza garantida em `finally` com `rm`), *Repeatable*, *Self-validating* e *Timely* (commit `b535046b`, PR #4197, junto à correção em `bin/main.js`).

- **T14 — `test/unit/bin.test.js` (`does not follow an existing dangling symlink with --no-clobber`, L125–140):**
  - *O que verifica:* Assegura que a opção `--no-clobber` impede escrita sobre um link simbólico quebrado, retornando erro e código `1` sem criar o arquivo alvo.
  - *Asserções (4):* 3 asserções executadas por `testInput` (L67–69: `assert.ok(await htmlIsEqual(...))`, `assert.strictEqual(mocks.stderr, ...)`, `assert.strictEqual(mocks.code, 1)`) + 1 `assert.rejects(access(target), { code: 'ENOENT' })` (L136).
  - *FIRST:* **Fragilidade em Repeatable:** configurado com `{ skip: process.platform === 'win32' }` (L125), sendo ignorado em ambientes Windows por limitações de permissão para criação de symlinks (é o 1 teste pulado nos logs da Etapa 1). **Parcial em Fast:** realiza I/O real em disco (`mkdtemp`, `symlink`, `access`, `rm`).

- **T15 — `test/unit/bin.test.js` (`config > -c`, L223–226):**
  - *O que verifica:* Valida o carregamento do arquivo `test/unit/fixtures/bin-config.js` (`breaks: true`) via flag `-c` em execução in-process com `testInput`.
  - *Asserções (3):* 3 asserções executadas dentro de `testInput` (L67–69).
  - *FIRST:* **Fragilidade confirmada em Independent:** `bin/main.js` (L14) importa o singleton global `marked` e `runConfig` chama `marked.use(markedConfig)` (L197). Como `bin.test.js` **não possui `beforeEach` nem `afterEach` restaurando `marked.setOptions(marked.getDefaults())`**, a execução de T15 deixa `marked.defaults.breaks = true` ativo para todos os testes `testInput` seguintes no mesmo processo.

- **T16 — `test/specs/commonmark/commonmark.0.31.2.json` (`Backslash escapes — Example 14`, L106–113):**
  - *O que verifica:* Conformidade com CommonMark 0.31.2 para escape de 9 construções sintáticas (ênfase, HTML, links, codespan, listas, título, definição de referência e entidade).
  - *Asserções (2):* 1 asserção de equivalência HTML e 1 verificação de tempo (`parse` abaixo de 1 s), ambas executadas por `runTests` (`@markedjs/testutils`).
  - *FIRST:* Plena conformidade nos 5 princípios; `test/run-spec-tests.js` (L6–9) cria `new Marked(options)` a cada exemplo.

- **T17 — `test/specs/gfm/gfm.0.29.json` (`[extension] Tables — Example 200`, L14–19):**
  - *O que verifica:* Conformidade com a extensão de tabelas do GFM 0.29 com pipes escapados (`\|`) em cabeçalho, `codespan` e texto em negrito.
  - *Asserções (2):* 1 asserção de equivalência HTML + 1 verificação de tempo, via `runTests` (`@markedjs/testutils`).
  - *FIRST:* Plena conformidade nos 5 princípios.

- **T18 — `test/specs/redos/quadratic_inline_masking.cjs` (`quadratic_inline_masking[2]`, L10–13):**
  - *O que verifica:* Prevenção de regressão de complexidade quadrática no "mascaramento" do texto inline com **100 mil links de referência** (`'[a]: x\n\n' + '[a] '.repeat(100000)`, cerca de 400 KB), garantindo saída correta (100 mil `<a href="x">a</a>`).
  - *Asserções (2):* `runTests` (`@markedjs/testutils`, `lib/run-tests.js`) faz duas verificações em todo caso não assíncrono: (1) a equivalência do HTML (`assert.ok(isEqual(...))`) e (2) o **limite de tempo**: mede só a chamada `parse` com `process.hrtime` e chama `assert.fail('took too long: ...s')` se ela levar 1 s ou mais.
  - *FIRST:* **Autovalidável (Sim):** o requisito de desempenho é verificado de forma explícita pelo limite de 1 s, não só pela correção do HTML. **Parcial em Fast:** é um dos casos mais pesados da suíte; no log da Etapa 1 ele aparece com 2.578 ms, porque esse tempo inclui também a comparação de um HTML de cerca de 2 MB (o `parse` em si fica abaixo de 1 s). **Parcial em Repeatable:** como o limite é em tempo real, ele depende da máquina; na Etapa 3, com a contagem de cobertura do V8 ligada, este mesmo caso estourou o limite em algumas execuções (de 1,003 s a 1,295 s) com o HTML correto. Excelente em **Timely**: adicionado no commit `9154f8f3` (PR #4017) junto à correção em `src/Lexer.ts`. A verificação estática de backtracking é complementada pelo script `npm run test:recheck`.

### 2.3 Evidência Empírica do Princípio *Timely* no Histórico Git
A inspeção dos 30 commits mais recentes da v18.2.1 (`git log -n 30 --stat 73d5116d`) mostra boa aderência ao princípio **Timely (T)**: dos **20** commits de correção (`fix:`), otimização (`perf:`) ou funcionalidade (`feat:`), **16** entregam o código de produção e os testes correspondentes **no mesmo commit/PR**. Exemplos concretos verificados:
- `1c5969e3` (#4218): correção em `src/Lexer.ts` acompanhada de 22 linhas de testes em `test/unit/marked.test.js`.
- `b535046b` (#4197): correção de flush de `stdout` em `bin/main.js` + **T13** em `test/unit/bin.test.js`.
- `de71210d` (#4206): correção em `src/rules.ts` + par `test/specs/new/link_destination_angle_brackets.{md,html}`.
- `9154f8f3` (#4017): correção de complexidade quadrática em `src/Lexer.ts` + **T18** em `test/specs/redos/quadratic_inline_masking.cjs`.
- `2608e810` (#3960): correção em `src/Tokenizer.ts` + **T01** em `test/unit/Lexer.test.js`.
- `6e96fa7b` (#3924): correção de *race condition* em `src/Hooks.ts`/`src/Instance.ts` + **T07** em `test/unit/Hooks.test.js`.

Os 4 commits sem teste no mesmo commit são 2 otimizações (`perf:`, `ffa06d52` e `95ccf6c1`), que dependem da suíte existente para provar que o comportamento não mudou, e 2 correções (`e2f77b4b`, #4178, e `ac2256e1`, #4183).

---

## 3. Análise de Dublês de Teste (Classificação de Gerard Meszaros)

A classificação a seguir baseia-se estritamente na taxonomia de **Gerard Meszaros** (*xUnit Test Patterns*, 2007), que categoriza cada dublê **pela forma como o teste o utiliza** (e não pelo nome atribuído à variável ou função no código).

### 3.1 Inventário e Classificação dos Dublês Encontrados

| Categoria (Meszaros) | Ocorrência Real (Arquivo / Teste / Linha) | Justificativa Comportamental (Como o Teste o Utiliza) |
| :--- | :--- | :--- |
| **Dummy** | `test/unit/bin.test.js` (`createMocks()`, L14–49, usado em **T14** e **T15**): `env: []`, `cwd: mock.fn(() => '/cwd')`, `stdin.setEncoding: mock.fn()`, `stdin.resume: mock.fn()` | Passados apenas para cumprir o contrato estrutural do objeto `nodeProcess` exigido por `main()` e `getStdin()`. Seus retornos não dirigem o fluxo de teste e seus registros `.mock.calls` nunca sofrem asserções. |
| **Dummy** | `test/unit/marked.test.js` (L843–854, `should merge extensions correctly`): `{ walkTokens: () => {} }`, `{ tokenizer: {} }`, `{ renderer: {} }` e `{ extensions: [] }` | Objetos e callbacks *no-op* fornecidos exclusivamente para satisfazer a assinatura da API sem executar lógica nem participar de verificações de interação. |
| **Stub** | `test/unit/Hooks.test.js` (L171–213, **T06**): hooks `preprocess`, `processAllTokens`, `postprocess` (com `await timeout()` de `test/unit/utils.js`) e `return () => []` em **T07** (L426) | Retornam strings/tokens determinísticos (com atraso assíncrono simulado por `utils.js`) para conduzir o pipeline de composição de hooks e verificar a saída HTML final. |
| **Stub** | `test/unit/instance.test.js` (L33–45, **T08**): `renderer.code`, `code: () => false`, `provideParser`; e **T09** (L163): `newHooks.preprocess = () => 'im marked hooks'` | Fornecem valores pré-programados (inclusive `false` para forçar o caminho de fallback) para validar regras de composição e isolamento entre instâncias. |
| **Stub** | `test/unit/bin.test.js` (`reports a rejected config function`, L259–270): fixture `test/unit/fixtures/bin-config-reject.cjs` | Stub de falha (*error stub*): função de configuração programada para rejeitar com um erro controlado e acionar o fluxo de escrita em `stderr` e código de saída `1` da CLI. |
| **Fake** | `test/unit/bin.test.js` (`createMocks()` L14–49 + `testInput()` L51–71, usados em **T14** e **T15**): `mocks.process` | **Achado conceitual relevante:** embora o helper se chame `createMocks()` e utilize `mock.fn()`, ele atua como um **Fake em memória de `node:process`**. Implementa buffers funcionais (`mocks.stdout += str` com invocação de `callback`), registro/disparo de eventos de stream (`stdin.on` → `data`/`error`/`end`) e captura de `exit(code)` sem encerrar o runner. Como todas as asserções em `testInput` verificam o **estado acumulado** (`mocks.stdout`, `mocks.stderr`, `mocks.code`) — e nenhuma inspeciona `.mock.calls` —, trata-se de um **Fake** na classificação de Meszaros. |
| **Mock** *(Test Spy)* | `test/unit/marked.test.js` (L59–63, **T11**): `mock.method(renderer, 'html')` e **T12** (L989–993): `mock.method(extension.renderer, 'paragraph')` | Instrumenta colaboradores via API nativa `mock.method` de `node:test` para verificar **expectativas de interação** (inspecionando `mock.calls[0].arguments[0].raw`). Em T12, o dublê é híbrido (Stub no retorno `'extension'` + Mock/Spy na verificação de argumentos). |
| **Mock** *(Test Spy)* | `test/unit/Hooks.test.js` (L424–434, **T07**): `receivedBlocks.push(block)` | Verificação comportamental manual: T07 grava os argumentos recebidos por `provideLexer` e valida, depois, que chegaram `block=true` e `block=false` em concorrência. |

> **Nota terminológica (Mock vs. Test Spy em Meszaros):** Na taxonomia estrita de Meszaros (5 categorias), as ocorrências listadas como *Mock* em T07, T11 e T12 desempenham o papel específico de **Test Spy**, pois gravam chamadas/argumentos indiretos para validação posterior via `node:assert`, em vez de possuírem auto-verificação embutida (*expect-before-act*). Na classificação em 4 grupos adotada neste estudo, enquadram-se em **Mock** por realizarem *verificação baseada em interação*.

> **Testes sem dublês:** os testes de `Parser.test.js` (T04, T05) e de especificação (T16–T18) não usam nenhum dublê. Eles trabalham só com dados (tokens escritos à mão ou pares entrada/saída), o que reforça a seção 3.2.

### 3.2 Por que o Núcleo do `marked` Dispensa Frameworks Pesados de Mocking
A análise de `package.json` confirma a ausência total de bibliotecas externas de mocking (como Sinon, Jest ou Testdouble). Três razões arquiteturais explicam essa escolha:
1. **Núcleo puro, determinístico e sem dependências de runtime:** `marked` é um compilador de texto (`string -> AST -> string`) com **zero `dependencies` em produção**. As classes `Lexer`, `Tokenizer`, `Parser`, `Renderer` e `Hooks` não acessam rede, banco de dados, sistema de arquivos nem relógio do sistema, tornando a verificação baseada em estado (comparação de AST ou HTML) naturalmente superior à verificação baseada em mocks.
2. **Arquitetura orientada a extensões (Princípio Aberto/Fechado):** a API `marked.use({ renderer, tokenizer, hooks, walkTokens, extensions })` foi desenhada para receber objetos literais JavaScript simples, permitindo injetar Stubs e Spies triviais em poucas linhas de código puro.
3. **Ferramental nativo suficiente:** para os poucos casos em que se deseja interceptar chamadas (`T11`, `T12` e o Fake de `bin.test.js`), o módulo nativo `node:test` já fornece `mock.fn()` e `mock.method()` sem introduzir dependências adicionais.

### 3.3 Tratamento de Dependências Externas e I/O em `bin.test.js`
A CLI é o único componente com I/O real. Para testá-la sem fragilidade excessiva, o projeto aplica **Injeção de Dependência** explícita: o executável `bin/marked.js` (L16) apenas invoca `main(process)`, delegando toda a lógica para `export async function main(nodeProcess)` em `bin/main.js` (L20–22, cujo próprio JSDoc registra: *"inject process so it can be mocked in tests"*). A partir dessa fronteira, `test/unit/bin.test.js` combina duas estratégias complementares:

1. **Testes isolados em memória (`testInput` + `createMocks`):** substituem `argv`, `stdin` (via callbacks `data`, `error` e `end`), `stdout.write`, `stderr.write` e `exit` por um **Fake em memória**, eliminando o custo de criar processos do SO para testar parsing de flags, mensagens de erro e fluxos de entrada padrão.
2. **Testes de integração com processos filhos e sistema de arquivos real (`execFileAsync`, `execAsync`, `mkdtemp`):** reservados para cenários que exigem semântica real do SO — drenagem de buffers grandes em pipes (`maxBuffer: 4 MiB` em **T13**), rejeição de módulos de configuração assíncronos e isolamento de processo para configurações que mutam `marked`. Arquivos temporários são isolados via `mkdtemp(resolve(tmpdir(), ...))` e sempre removidos em blocos `try ... finally`, enquanto configurações fixas residem em `test/unit/fixtures/`.
3. **Pontos de atenção identificados no isolamento de I/O:**
   - As operações de `node:fs/promises` e `os.homedir()` não são injetadas em `main()`; assim, quando `--config` não é informado, `bin/main.js` (L208–221) procura `~/.marked.json`, `~/.marked.js` e `~/.marked/index.js` no diretório home real da máquina, criando risco potencial de interferência ambiental.
   - O helper `execMarked()` (`test/unit/bin.test.js`, L86–103) monta uma linha de comando shell via `execAsync` sem aspas ao redor de `${execPath}` (L94), tornando os testes do bloco `describe('exec')` suscetíveis a falhas em diretórios cujo caminho contenha espaços.

---

## 4. Resumo Executivo para Defesa Oral (Roteiro de 2 Minutos)

- **Estratégia amostral sólida:** Analisamos 18 testes distribuídos por amostragem estratificada — 15 testes de unidade proporcionalmente distribuídos por todos os 6 arquivos de `test/unit/` (2 a 3 por arquivo) e 3 testes representativos de `test/specs/` (CommonMark 0.31.2, GFM 0.29 e ReDoS) — cobrindo 33 asserções (média de 1,83 por teste).
- **Alta maturidade no núcleo do compilador:** Os testes de `Lexer`, `Parser`, `Hooks`, `instance`, `marked` e das especificações são rápidos, determinísticos, autovalidáveis e coesos. O histórico Git confirma boa aderência ao princípio **Timely**: 16 dos 20 últimos commits de `fix`/`perf`/`feat` trazem os testes no mesmo commit.
- **Uso criterioso de dublês sem frameworks externos:** Por ter arquitetura pura de compilador com zero dependências de runtime e design extensível (`marked.use`), o `marked` dispensa ferramentas como Sinon/Jest, usando funções puras (Stubs), `mock.method` nativo do `node:test` e spies manuais. Um destaque técnico relevante é que `createMocks()` em `bin.test.js`, apesar do nome, comporta-se segundo Meszaros como um **Fake em memória de `node:process`** injetado por Injeção de Dependência em `main(nodeProcess)`, validado por estado e não por `mock.calls`.
- **Principais pontos de atenção (fragilidades FIRST identificadas):**
  1. **Independência (vazamento de singleton global):** Em `marked.test.js` (`changeDefaults`, T10), `setOptions({ test: true })` polui `defaults.test` de forma irreversível porque `setOptions(getDefaults())` faz merge raso e não deleta chaves extras; em `bin.test.js` (T15), `testInput` com `-c` muta o singleton `marked` sem `beforeEach`/`afterEach` de limpeza; e em `instance.test.js` (T09), falta `afterEach` após mutar o singleton.
  2. **Velocidade e repetibilidade na CLI (`bin.test.js`):** Testes com subprocesso e pipe de 2 MiB (T13) degradam o critério *Fast*; o teste de symlink com `--no-clobber` (T14) é pulado no Windows (`skip: process.platform === 'win32'`), reduzindo *Repeatable*; além disso, a CLI sem `--config` lê `~/.marked.json` real e `execMarked` não protege caminhos com espaços.
  3. **Limite de tempo dependente da máquina nos casos de ReDoS:** os casos de `test/specs/redos/` (T18) verificam o HTML **e** um limite explícito de 1 s no `parse`. Isso torna o requisito de desempenho autovalidável, mas o resultado depende da máquina: com a cobertura do V8 ligada (Etapa 3), o mesmo caso passou de 1 s em algumas execuções.
- **Conclusão de síntese:** Trata-se de uma suíte enxuta, idiomática e de altíssima eficácia para um compilador crítico de mercado, cujas poucas fragilidades concentram-se exatamente nas fronteiras clássicas de teste de software: **estado global (singleton)**, **I/O de sistema operacional (CLI)** e **medição de tempo real**.

---

## 5. Como os números foram obtidos

Na raiz do repositório, branch `trabalho-v18.2.1`:

| Número | Comando / procedimento |
|---|---|
| Blocos `it()` por arquivo (235 no total) | `grep -cE "^\s*(it\|test)(\.only\|\.skip)?\(" test/unit/<arquivo>.test.js` |
| Casos executados por arquivo (254 no total) | log da Etapa 1 (`raio-x/evidencias/etapa1/test-unit.log`, `ℹ tests 254`) e a contagem por arquivo em `raio-x/evidencias/etapa2/classificacao-unit.tsv` |
| Casos de especificação por pasta (1.653) | `getTests()` de `@markedjs/testutils` (ver `raio-x/etapa2-piramide.md`, seção 6) |
| 28 exemplos GFM e 652 CommonMark | `node -e "console.log(require('./test/specs/gfm/gfm.0.29.json').length)"` (idem para `commonmark.0.31.2.json`) |
| 37 casos em 25 arquivos `.cjs` de `redos/` | soma de `require(arquivo).length` (ou 1, quando o arquivo exporta um único objeto) para cada `test/specs/redos/*.cjs` |
| Linhas de cada teste (seção 1.3) | início e fim de cada chamada `it(...)`, extraídos com o compilador do TypeScript |
| Asserções por teste | leitura do corpo de cada teste e dos helpers citados na observação da seção 2 |
| Commits de cada teste (*Timely*) | `git log -S "<nome do teste>" 73d5116d -- test/unit` e `git show --stat <commit>` |
| 16 de 20 commits com teste | para cada commit de `git log -n 30 73d5116d` cujo título começa com `fix`, `perf` ou `feat`, verificar se `git show --stat` inclui algum arquivo em `test/` |
| Limite de 1 s nos casos de especificação | `node_modules/@markedjs/testutils/lib/run-tests.js` (`process.hrtime` em volta do `parse` e `assert.fail('took too long')`) |
