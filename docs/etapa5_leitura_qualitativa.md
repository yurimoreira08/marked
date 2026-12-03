# Etapa 5 — Leitura Qualitativa dos Testes (`marked`, commit `dd9fbbe8`)

**Repositório:** `marked` (v18.3.0, commit `dd9fbbe8`)  
**Stack de testes:** `node:test`, `node:assert` e `@markedjs/testutils` (Node.js `>= 20`, sem frameworks externos de mocking).

---

## 1. Critério de Amostragem Estratificada

### 1.1 Universo de Testes Analisado
O repositório organiza sua suíte automatizada em dois grandes eixos executados pelo runner nativo `node:test` com asserções de `node:assert` e utilitários de comparação HTML de `@markedjs/testutils`:

1. **Testes de Unidade e CLI (`test/unit/`):** 6 arquivos de teste imperativos, totalizando **252 blocos `it()`** no código-fonte (**279 casos executados** considerando laços `for` parametrizados) e 1 arquivo auxiliar (`test/unit/utils.js`, contendo apenas o helper assíncrono `timeout(ms = 1)`):
   - `test/unit/Lexer.test.js`: 77 blocos `it()` (77 casos).
   - `test/unit/marked.test.js`: 64 blocos `it()` (80 casos executados).
   - `test/unit/bin.test.js`: 41 blocos `it()` (50 casos executados).
   - `test/unit/Hooks.test.js`: 33 blocos `it()` (33 casos).
   - `test/unit/Parser.test.js`: 28 blocos `it()` (28 casos).
   - `test/unit/instance.test.js`: 9 blocos `it()` (11 casos executados).
2. **Testes de Especificação (`test/specs/`):** **1.664 casos** orientados a dados (*data-driven*), executados uniformemente por `test/run-spec-tests.js`:
   - `commonmark/` (`test/specs/commonmark/commonmark.0.31.2.json`): 652 exemplos.
   - `gfm/` (`test/specs/gfm/gfm.0.29.json` + `commonmark.0.31.2.json` com `gfm: true`): 680 exemplos (28 extensões GFM + 652 base).
   - `new/`: 262 pares `.md`/`.html` (regressões recentes e casos com `renderExact: true`, como `test/specs/new/image_alt_autolink_entities.md`).
   - `original/`: 22 pares `.md`/`.html` legados sob modo `pedantic: true` (ex.: `test/specs/original/amps_and_angles_encoding.md`).
   - `redos/`: 48 casos de prevenção a backtracking/complexidade quadrática (40 casos em 28 arquivos `.cjs` + 8 pares `.md`/`.html`).

### 1.2 Justificativa Metodológica da Amostragem Estratificada
Em razão do elevado volume total de casos (>1.900 execuções), adotou-se a **amostragem estratificada proporcional com alocação qualitativa** de **18 testes**. Essa estratégia evita o viés de seleção que ocorreria ao inspecionar apenas um módulo (por exemplo, somente o `Lexer` ou somente os testes de conformidade CommonMark) e garante representatividade estrutural das duas naturezas distintas da suíte:

- **Sobreamostragem intencional dos testes de unidade (15 de 18 testes):** os arquivos de `test/unit/*.test.js` são **imperativos e altamente heterogêneos** — exercitam tokenização, AST, renderização, hooks assíncronos/concorrência, isolamento de instâncias, extensões, segurança contra *prototype lookup* e I/O de linha de comando. A distribuição foi feita de forma monotonicamente proporcional ao tamanho de cada arquivo: **3 testes** para cada um dos três maiores arquivos (`Lexer.test.js`, `marked.test.js`, `bin.test.js`) e **2 testes** para cada um dos três menores (`Hooks.test.js`, `Parser.test.js`, `instance.test.js`).
- **Representação por estrato dos testes de especificação (3 de 18 testes):** embora `test/specs/` concentre a maior quantidade numérica de casos, eles são **homogêneos e orientados a dados**, executados pelo mesmo harness (`test/run-spec-tests.js` + `@markedjs/testutils`). Assim, selecionar 1 caso de `commonmark/`, 1 de `gfm/` e 1 de `redos/` captura os três pilares críticos das especificações (conformidade normativa base, extensões GFM e resistência algorítmica a ReDoS).

### 1.3 Relação dos 18 Testes Selecionados

| ID | Estrato / Arquivo | Nome / Descrição do Caso de Teste | Linhas |
| :--- | :--- | :--- | :---: |
| **T01** | `test/unit/Lexer.test.js` | `Lexer > rejected table headers > does not scan table body rows after a header-column mismatch` | L339–352 |
| **T02** | `test/unit/Lexer.test.js` | `Lexer > inline > inlineTokens > escaped punctuation inside emphasis` | L1764–1797 |
| **T03** | `test/unit/Lexer.test.js` | `Lexer > multiple instances > should produce identical tokens when multiple Lexer instances lex the same input (issue #3854)` | L2305–2316 |
| **T04** | `test/unit/Parser.test.js` | `Parser > keeps custom image text rendering and the original tokens` | L26–34 |
| **T05** | `test/unit/Parser.test.js` | `Parser > ignores inherited Object.prototype properties on extensions.renderers` | L584–594 |
| **T06** | `test/unit/Hooks.test.js` | `Hooks > should process all hooks in reverse` | L171–213 |
| **T07** | `test/unit/Hooks.test.js` | `Hooks > should pass correct block to provideLexer for concurrent async parse and parseInline` | L415–435 |
| **T08** | `test/unit/instance.test.js` | `Marked > should preserve a numeric renderer result through a custom parser after falling back` | L30–51 |
| **T09** | `test/unit/instance.test.js` | `Marked > use class objects > allow new Hooks()` | L160–170 |
| **T10** | `test/unit/marked.test.js` | `marked unit > changeDefaults > should change global defaults` | L48–53 |
| **T11** | `test/unit/marked.test.js` | `marked unit > inlineLexer > should send html to renderer.html` | L57–64 |
| **T12** | `test/unit/marked.test.js` | `marked unit > use extension > should use renderer` | L980–994 |
| **T13** | `test/unit/bin.test.js` | `bin/marked > output > writes all error output before exiting when stderr is piped` | L121–140 |
| **T14** | `test/unit/bin.test.js` | `bin/marked > output > does not follow an existing dangling symlink with --no-clobber` | L160–175 |
| **T15** | `test/unit/bin.test.js` | `bin/marked > config > -c` | L264–267 |
| **T16** | `test/specs/commonmark/commonmark.0.31.2.json` | `CommonMark 0.31.2 > Backslash escapes (Example 14)` | L106–113 |
| **T17** | `test/specs/gfm/gfm.0.29.json` | `GFM 0.29 > [extension] Tables (Example 200)` | L14–19 |
| **T18** | `test/specs/redos/quadratic_adjacent_links.cjs` | `ReDoS > quadratic_adjacent_links (issue #4273)` | L1–9 |

---

## 2. Ficha de Análise Individual (18 Testes) e Princípios FIRST

> **Observação sobre helpers de asserção e `test/unit/utils.js`:** O arquivo `test/unit/utils.js` possui apenas 5 linhas e exporta exclusivamente `timeout(ms = 1)` (atraso assíncrono baseado em `setTimeout`), **não executando nenhuma asserção**. Os helpers que encapsulam asserções são locais a cada arquivo de teste: `expectTokens` / `expectInlineTokens` em `Lexer.test.js` (1 `assert.deepEqual` por chamada), `expectHtml` em `Parser.test.js` (1 `assert.ok`), `testInput` em `bin.test.js` (3 asserções: 1 `assert.ok` + 2 `assert.strictEqual`) e `runTests` de `@markedjs/testutils` nos testes de especificação (1 asserção de comparação HTML por caso). Todas essas asserções indiretas foram contabilizadas abaixo.

### 2.1 Tabela Consolidada (Amostra de 18 Testes)

| ID | Arquivo + Teste | Asserções | **F** | **I** | **R** | **S** | **T** | Principal Achado / Fragilidade |
| :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **T01** | `Lexer.test.js` — `does not scan table body rows after a header-column mismatch` | **2** | Sim | Sim | Sim | Sim | Sim | Spy manual elegante; commit `a0925cca` (#4213). |
| **T02** | `Lexer.test.js` — `escaped punctuation inside emphasis` | **2** | Sim | Sim | Sim | Sim | Sim | 2× helper `expectInlineTokens` (`assert.deepEqual`). |
| **T03** | `Lexer.test.js` — `should produce identical tokens... (issue #3854)` | **1** | Sim | Sim | Sim | Sim | Sim | Regressão explícita de isolamento entre instâncias. |
| **T04** | `Parser.test.js` — `keeps custom image text rendering and the original tokens` | **3** | Sim | Sim | Sim | Sim | Sim | Valida saída, imutabilidade (`structuredClone`) e `textRenderer`. |
| **T05** | `Parser.test.js` — `ignores inherited Object.prototype properties on extensions.renderers` | **2** | Sim | Sim | Sim | Sim | Sim | Segurança contra *prototype lookup*; commit `c5723075` (#4271). |
| **T06** | `Hooks.test.js` — `should process all hooks in reverse` | **2** | Sim* | Sim | Sim | Sim | Sim | *Usa `timeout(1)` de `utils.js` (atraso mínimo de timer). |
| **T07** | `Hooks.test.js` — `should pass correct block to provideLexer for concurrent async...` | **1** | Sim* | Sim | Sim | Sim | Sim | Ordena array (`.sort()`) para determinismo sob `Promise.all`. |
| **T08** | `instance.test.js` — `should preserve a numeric renderer result... after falling back` | **2** | Sim | Sim | Sim | Sim | Sim | Testa valor falsy `0` e fallback; commit `e43ceef4` (#4162). |
| **T09** | `instance.test.js` — `allow new Hooks()` | **2** | Sim | **Parcial** | Sim | Sim | Sim | Muta singleton global `marked` sem `afterEach` de limpeza. |
| **T10** | `marked.test.js` — `should change global defaults` | **2** | Sim | **Frágil** | Sim | Sim | Sim | Vaza chave `defaults.test = true` que `setOptions(getDefaults())` não apaga. |
| **T11** | `marked.test.js` — `should send html to renderer.html` | **1** | Sim | Sim | Sim | Sim | Sim | Usa `mock.method` nativo do `node:test`. |
| **T12** | `marked.test.js` — `should use renderer` | **2** | Sim | Sim | Sim | Sim | Sim | Combina verificação de interação (`mock.calls`) e estado (HTML). |
| **T13** | `bin.test.js` — `writes all error output before exiting when stderr is piped` | **5** | **Frágil** | Sim | Sim | Sim | Sim | Subprocesso Node + arquivo temp de ~1,7 MB (lento). |
| **T14** | `bin.test.js` — `does not follow an existing dangling symlink with --no-clobber` | **4** | **Parcial** | Sim | **Frágil** | Sim | Sim | I/O em disco e `{ skip: process.platform === 'win32' }`. |
| **T15** | `bin.test.js` — `config > -c` | **3** | Sim | **Frágil** | Sim | Sim | Sim | Muta singleton `marked` (`breaks: true`) in-process sem reset. |
| **T16** | `commonmark.0.31.2.json` — `Backslash escapes (Example 14)` | **1** | Sim | Sim | Sim | Sim | Sim | Instância nova `new Marked(options)` por caso. |
| **T17** | `gfm.0.29.json` — `[extension] Tables (Example 200)` | **1** | Sim | Sim | Sim | Sim | Sim | Valida pipes escapados em tabela GFM sob `gfm: true`. |
| **T18** | `quadratic_adjacent_links.cjs` — `ReDoS (issue #4273)` | **1** | **Parcial** | Sim | Sim | Sim* | Sim | Payload de 200 KB; *performance validada implicitamente (sem SLA em ms). |

*Totais da amostra: **37 asserções** distribuídas em 18 testes (**média de 2,06 asserções/teste**), demonstrando testes granulares e bem focados.*

### 2.2 Detalhamento Individual das Fichas

- **T01 — `test/unit/Lexer.test.js` (`does not scan table body rows after a header-column mismatch`, L339–352):**
  - *O que verifica:* Garante que `lexer.tokenizer.table('a|b\n-|-|-\n1|2|3\n4|5|6')` rejeita a tabela (`undefined`) sem invocar o regex completo `rules.block.table.exec` para varrer as linhas do corpo.
  - *Asserções (2):* `assert.strictEqual(..., undefined)` (L350) e `assert.strictEqual(bodyScans, 0)` (L351).
  - *FIRST:* Atende integralmente aos 5 princípios. Rápido (<1 ms), instância local de `Lexer`, determinístico, autovalidável e adicionado no mesmo commit da otimização (`a0925cca`, PR #4213).

- **T02 — `test/unit/Lexer.test.js` (`escaped punctuation inside emphasis`, L1764–1797):**
  - *O que verifica:* Valida a geração exata de tokens inline (`strong`, `em`, `text`, `escape`) para caracteres de pontuação escapados dentro e após delimitadores de ênfase (`**strong text\[**\]` e `_em\<pha\>sis_`).
  - *Asserções (2):* 2 chamadas ao helper `expectInlineTokens` (L20–26), cada qual executando `assert.deepEqual(outTokens, tokens)`.
  - *FIRST:* Plena conformidade nos 5 critérios (execução pura em memória com nova instância de `Lexer` a cada chamada do helper).

- **T03 — `test/unit/Lexer.test.js` (`should produce identical tokens when multiple Lexer instances lex the same input (issue #3854)`, L2305–2316):**
  - *O que verifica:* Garante ausência de corrupção de estado compartilhado (`_defaults.tokenizer.lexer`) quando duas instâncias distintas de `Lexer` tokenizam sequencialmente a mesma entrada `'Test'`.
  - *Asserções (1):* `assert.deepEqual(tokensA, tokensB)` (L2315).
  - *FIRST:* Plena conformidade nos 5 critérios; evidencia fortemente *Timely* ao referenciar diretamente a issue #3854.

- **T04 — `test/unit/Parser.test.js` (`keeps custom image text rendering and the original tokens`, L26–34):**
  - *O que verifica:* Assegura que o atributo `alt` de imagens respeita sobrescritas em `parser.textRenderer.strong`, preserva entidades literais em `codespan` e escapes, não muta o array `tokens` original (comparado contra `structuredClone(tokens)`) e mantém `parser.textRenderer.codespan` íntegro.
  - *Asserções (3):* `assert.strictEqual` (L31), `assert.deepStrictEqual` (L32) e `assert.strictEqual` (L33).
  - *FIRST:* Plena conformidade; adicionado no commit `04f1c6e5` (PR #4232) junto à correção em `src/Renderer.ts`.

- **T05 — `test/unit/Parser.test.js` (`ignores inherited Object.prototype properties on extensions.renderers`, L584–594):**
  - *O que verifica:* Valida que tanto `parser.parse` quanto `parser.parseInline` rejeitam tokens cujo `type` coincide com propriedades herdadas de `Object.prototype` (`toString`) quando `extensions.renderers` é um objeto comum `{}`, lançando erro explícito.
  - *Asserções (2):* 2 chamadas a `assert.throws(..., /Token with "toString" type was not found\./)` (L586–593).
  - *FIRST:* Plena conformidade; criado no commit `c5723075` (PR #4271) junto à correção de `Object.hasOwn` em `src/Parser.ts`.

- **T06 — `test/unit/Hooks.test.js` (`should process all hooks in reverse`, L171–213):**
  - *O que verifica:* Valida a ordem reversa de execução de múltiplos hooks (`preprocess`, `processAllTokens`, `postprocess`) registrados em duas chamadas a `marked.use`, incluindo execução assíncrona e retorno de `Promise`.
  - *Asserções (2):* `assert.ok(promise instanceof Promise)` (L203) e `assert.strictEqual(html.trim(), ...)` (L205–212).
  - *FIRST:* Atende todos os critérios, com pequena observação em **Fast**: o uso de `await timeout()` (`test/unit/utils.js`) introduz atraso artificial mínimo de 1 ms (sujeito à granularidade do agendador do SO, ~1–15 ms no Windows). Isolamento garantido pelo `beforeEach` que instancia `marked = new Marked()`.

- **T07 — `test/unit/Hooks.test.js` (`should pass correct block to provideLexer for concurrent async parse and parseInline`, L415–435):**
  - *O que verifica:* Confirma inexistência de *race condition* ao executar `marked.parse` e `marked.parseInline` em paralelo (`Promise.all`) com hook assíncrono, garantindo entrega de `block=true` e `block=false` a `provideLexer`.
  - *Asserções (1):* `assert.deepStrictEqual(receivedBlocks.slice().sort(), [false, true])` (L434).
  - *FIRST:* Destaque positivo em **Repeatable**: a normalização com `.sort()` elimina qualquer dependência da ordem de resolução concorrente do event loop. Leve atraso de `timeout(1)` em **Fast**; introduzido no commit `6e96fa7b` (PR #3924).

- **T08 — `test/unit/instance.test.js` (`should preserve a numeric renderer result through a custom parser after falling back`, L30–51):**
  - *O que verifica:* Verifica que retornos numéricos de um `renderer.code` customizado — incluindo o valor *falsy* `0` — não são descartados por um `provideParser` customizado mesmo após fallback de um renderer anterior que retorna `false`.
  - *Asserções (2 por variante):* `assert.strictEqual(instance.parse('```\n```'), 0)` (L48) e `assert.strictEqual(instance.parse('```\nabc\n```'), 3)` (L49).
  - *FIRST:* Plena conformidade; commit `e43ceef4` (PR #4162).

- **T09 — `test/unit/instance.test.js` (`allow new Hooks()`, L160–170):**
  - *O que verifica:* Confirma que uma instância da classe `Hooks` com método `preprocess` sobrescrito funciona igualmente em uma instância `new Marked()` e no singleton global `marked`.
  - *Asserções (2):* `assert.strictEqual` para `marked1.parse` (L168) e `marked.parse` (L169).
  - *FIRST:* **Fragilidade parcial em Independent:** o bloco `describe('use class objects')` define `beforeEach(() => marked.setOptions(marked.getDefaults()))` (L124), mas **não possui `afterEach`**. Como T09 muta o singleton global `marked.use({ hooks: newHooks })`, o estado global permanece sujo após o término do bloco (só não causa falha em cadeia porque T09 é o último teste do arquivo e o `node:test` isola arquivos em processos distintos).

- **T10 — `test/unit/marked.test.js` (`should change global defaults`, L48–53):**
  - *O que verifica:* Confirma que `setOptions({ test: true })` atualiza o singleton global `defaults` e que a alteração persiste em importação dinâmica subsequente do módulo ESM.
  - *Asserções (2):* `assert.ok(!defaults.test)` (L50) e `assert.ok((await import(...)).defaults.test)` (L52).
  - *FIRST:* **Fragilidade confirmada em Independent:** embora o `beforeEach` do arquivo (L10) execute `setOptions(getDefaults())`, a implementação em `src/Instance.ts` (L299–302) faz `{ ...this.defaults, ...opt }`. Como `_getDefaults()` contém apenas as 10 chaves oficiais, **a propriedade extra `defaults.test = true` nunca é removida** no restante da execução do arquivo. Caso o teste seja executado duas vezes no mesmo processo, a asserção da L50 falhará.

- **T11 — `test/unit/marked.test.js` (`should send html to renderer.html`, L57–64):**
  - *O que verifica:* Valida que o lexer inline despacha uma tag HTML bruta (`<img ... />`) para o método `renderer.html` do renderizador fornecido.
  - *Asserções (1):* `assert.strictEqual(renderer.html.mock.calls[0].arguments[0].raw, ...)` (L63).
  - *FIRST:* Plena conformidade nos 5 princípios.

- **T12 — `test/unit/marked.test.js` (`should use renderer`, L980–994):**
  - *O que verifica:* Garante que um método `renderer.paragraph` registrado via `marked.use` é invocado com o token esperado (`raw: 'text'`) e tem seu retorno utilizado como saída HTML final.
  - *Asserções (2):* `assert.strictEqual` sobre `mock.calls[0].arguments[0].raw` (L992) e sobre `html` (L993).
  - *FIRST:* Plena conformidade nos 5 princípios. *(Nota qualitativa adicional no mesmo arquivo: o teste `'should merge extensions correctly'`, nas L843–854, não contém nenhuma asserção explícita — nem mesmo `assert.doesNotThrow` —, confiando apenas na ausência de exceção não tratada, o que reduz ligeiramente a clareza de autovalidação.)*

- **T13 — `test/unit/bin.test.js` (`writes all error output before exiting when stderr is piped`, L121–140):**
  - *O que verifica:* Garante que a CLI drena completamente ~1,7 MB de mensagem de erro em `stderr` redirecionado via pipe antes de finalizar o processo com código de saída `1`.
  - *Asserções (5):* 1 `assert.rejects(...)` (L127) + 4 `assert.strictEqual(...)` internos verificando `err.code`, `err.stdout`, `err.stderr.length` e `err.stderr` (L131–134).
  - *FIRST:* **Fragilidade em Fast:** por criar diretório/arquivo temporário em disco (`mkdtemp`/`writeFile`), inicializar um subprocesso real de Node.js (`execFileAsync`) e trafegar ~1,7 MB em pipe, sua execução é ordens de grandeza mais lenta que testes unitários em memória (característica de teste de integração CLI). Atende bem a *Independent* (limpeza garantida em `finally` com `rm`), *Repeatable*, *Self-validating* e *Timely* (commit `6c2a5ab4`, PR #4263).

- **T14 — `test/unit/bin.test.js` (`does not follow an existing dangling symlink with --no-clobber`, L160–175):**
  - *O que verifica:* Assegura que a opção `--no-clobber` impede escrita sobre um link simbólico quebrado, retornando erro e código `1` sem criar o arquivo alvo.
  - *Asserções (4):* 3 asserções executadas por `testInput` (L70–72: `assert.ok(await htmlIsEqual(...))`, `assert.strictEqual(mocks.stderr, ...)`, `assert.strictEqual(mocks.code, 1)`) + 1 `assert.rejects(access(target), { code: 'ENOENT' })` (L171).
  - *FIRST:* **Fragilidade em Repeatable:** configurado com `{ skip: process.platform === 'win32' }` (L160), sendo ignorado em ambientes Windows por limitações de permissão para criação de symlinks. **Parcial em Fast:** realiza I/O real em disco (`mkdtemp`, `symlink`, `access`, `rm`).

- **T15 — `test/unit/bin.test.js` (`config > -c`, L264–267):**
  - *O que verifica:* Valida o carregamento do arquivo `test/unit/fixtures/bin-config.js` (`breaks: true`) via flag `-c` em execução in-process com `testInput`.
  - *Asserções (3):* 3 asserções executadas dentro de `testInput` (L70–72).
  - *FIRST:* **Fragilidade confirmada em Independent:** `bin/main.js` (L14) importa o singleton global `marked` e `runConfig` chama `marked.use(markedConfig)` (L215). Como `bin.test.js` **não possui `beforeEach` nem `afterEach` restaurando `marked.setOptions(marked.getDefaults())`**, a execução de T15 deixa `marked.defaults.breaks = true` ativo para todos os testes `testInput` seguintes no mesmo processo.

- **T16 — `test/specs/commonmark/commonmark.0.31.2.json` (`Backslash escapes — Example 14`, L106–113):**
  - *O que verifica:* Conformidade com CommonMark 0.31.2 para escape de 9 construções sintáticas (ênfase, HTML, links, codespan, listas, título, definição de referência e entidade).
  - *Asserções (1):* 1 asserção de equivalência HTML executada por `runTests` (`@markedjs/testutils`).
  - *FIRST:* Plena conformidade nos 5 princípios; `test/run-spec-tests.js` (L6–9) cria `new Marked(options)` a cada exemplo.

- **T17 — `test/specs/gfm/gfm.0.29.json` (`[extension] Tables — Example 200`, L14–19):**
  - *O que verifica:* Conformidade com a extensão de tabelas do GFM 0.29 com pipes escapados (`\|`) em cabeçalho, `codespan` e texto em negrito.
  - *Asserções (1):* 1 asserção de equivalência HTML via `runTests` (`@markedjs/testutils`).
  - *FIRST:* Plena conformidade nos 5 princípios.

- **T18 — `test/specs/redos/quadratic_adjacent_links.cjs` (`ReDoS — issue #4273`, L1–9):**
  - *O que verifica:* Prevenção de regressão de complexidade quadrática em 40.000 links adjacentes (`'[a](b)'.repeat(40000)` ≈ 200 KB), garantindo compilação linear e saída correta.
  - *Asserções (1):* 1 asserção de equivalência HTML via `runTests` (`@markedjs/testutils`).
  - *FIRST:* **Parcial em Fast:** processa entrada sintética massiva (200 KB → >800 KB de HTML), sendo mais custoso que testes unitários típicos (embora execute em poucos milissegundos sem a regressão). **Ressalva em Self-validating:** a asserção verifica a correção funcional do HTML, mas não impõe um limiar explícito de tempo (o requisito de não-backtracking é verificado apenas indiretamente pela não-trava do runner e complementado pelo script dedicado `npm run test:recheck` com a biblioteca `recheck`). Excelente em **Timely**: adicionado no commit `f5ffd221` (PR #4274) junto à correção em `src/rules.ts`.

### 2.3 Evidência Empírica do Princípio *Timely* no Histórico Git
A inspeção do histórico recente do repositório (`git log -n 20 --stat`) comprova aderência rigorosa ao princípio **Timely (T)**: virtualmente todos os commits de correção (`fix:`), otimização (`perf:`) ou funcionalidade (`feat:`) entregam o código de produção e os testes correspondentes no **mesmo commit/PR**. Exemplos concretos diretamente verificados:
- `dd9fbbe8` (#4265): alteração em `bin/main.js` acompanhada de 17 linhas de testes em `test/unit/bin.test.js`.
- `8e298c1d` (#4275): correção em `src/Renderer.ts` acompanhada de testes unitários em `test/unit/Parser.test.js` e fixture exata em `test/specs/new/image_alt_autolink_entities.{md,html}`.
- `c5723075` (#4271): correção em `src/Parser.ts` + **T05** em `test/unit/Parser.test.js`.
- `f5ffd221` (#4274): correção de ReDoS em `src/rules.ts` + **T18** em `test/specs/redos/quadratic_adjacent_links.cjs`.
- `6c2a5ab4` (#4263): correção de flush de `stderr` em `bin/main.js` + **T13** em `test/unit/bin.test.js`.
- `a0925cca` (#4213): otimização em `src/Tokenizer.ts`/`src/rules.ts` + **T01** em `test/unit/Lexer.test.js`.

---

## 3. Análise de Dublês de Teste (Classificação de Gerard Meszaros)

A classificação a seguir baseia-se estritamente na taxonomia de **Gerard Meszaros** (*xUnit Test Patterns*, 2007), que categoriza cada dublê **pela forma como o teste o utiliza** (e não pelo nome atribuído à variável ou função no código).

### 3.1 Inventário e Classificação dos Dublês Encontrados

| Categoria (Meszaros) | Ocorrência Real (Arquivo / Teste / Linha) | Justificativa Comportamental (Como o Teste o Utiliza) |
| :--- | :--- | :--- |
| **Dummy** | `test/unit/bin.test.js` (`createMocks()`, L25–45, usado em **T14** e **T15**): `env: []`, `cwd: mock.fn(() => '/cwd')`, `stdin.setEncoding: mock.fn()`, `stdin.resume: mock.fn()` | Passados apenas para cumprir o contrato estrutural do objeto `nodeProcess` exigido por `main()` e `getStdin()`. Seus retornos não dirigem o fluxo de teste e seus registros `.mock.calls` nunca sofrem asserções. |
| **Dummy** | `test/unit/marked.test.js` (L843–854, `should merge extensions correctly`): `{ walkTokens: () => {} }`, `{}` e `test/unit/Parser.test.js` (L585–587, **T05**): `{ extensions: { renderers: {} } }` | Objetos e callbacks *no-op* fornecidos exclusivamente para satisfazer a assinatura da API sem executar lógica nem participar de verificações de interação. |
| **Stub** | `test/unit/Parser.test.js` (L28, **T04**): `parser.textRenderer.strong = () => 'custom'` | Substitui o método real do renderizador de texto para injetar uma entrada indireta controlada (`'custom'`), permitindo verificar se o `Parser` respeita renderização customizada no atributo `alt`. |
| **Stub** | `test/unit/Hooks.test.js` (L171–213, **T06**): hooks `preprocess`, `processAllTokens`, `postprocess` (com `await timeout()` de `test/unit/utils.js`) e `return () => []` em **T07** (L426) | Retornam strings/tokens determinísticos (com atraso assíncrono simulado por `utils.js`) para conduzir o pipeline de composição de hooks e verificar a saída HTML final. |
| **Stub** | `test/unit/instance.test.js` (L33–45, **T08**): `renderer.code`, `code: () => false`, `provideParser`; e **T09** (L163): `newHooks.preprocess = () => 'im marked hooks'` | Fornecem valores pré-programados (inclusive `false` para forçar o caminho de fallback) para validar regras de composição e isolamento entre instâncias. |
| **Stub** | `test/unit/bin.test.js` (L126, **T13**): arquivo temporário `config.cjs` com função que sempre lança `Error(message)` (e fixture `test/unit/fixtures/bin-config-reject.cjs`) | Stub de falha (*error stub*) programado para rejeitar/lançar erro controlado e acionar o fluxo de escrita em `stderr` da CLI. |
| **Fake** | `test/unit/bin.test.js` (`createMocks()` L14–52 + `testInput()` L54–74, usados em **T14** e **T15**): `mocks.process` | **Achado conceitual relevante:** embora o helper se chame `createMocks()` e utilize `mock.fn()`, ele atua como um **Fake em memória de `node:process`**. Implementa buffers funcionais (`mocks.stdout += str` com invocação de `callback`), registro/disparo de eventos de stream (`stdin.on` → `data`/`error`/`end`) e captura de `exit(code)` sem encerrar o runner. Como todas as asserções em `testInput` verificam o **estado acumulado** (`mocks.stdout`, `mocks.stderr`, `mocks.code`) — e nenhuma inspeciona `.mock.calls` —, trata-se de um **Fake** na classificação de Meszaros. |
| **Mock** *(Test Spy)* | `test/unit/marked.test.js` (L59–63, **T11**): `mock.method(renderer, 'html')` e **T12** (L989–993): `mock.method(extension.renderer, 'paragraph')` | Instrumenta colaboradores via API nativa `mock.method` de `node:test` para verificar **expectativas de interação** (inspecionando `mock.calls[0].arguments[0].raw`). Em T12, o dublê é híbrido (Stub no retorno `'extension'` + Mock/Spy na verificação de argumentos). |
| **Mock** *(Test Spy)* | `test/unit/Lexer.test.js` (L341–351, **T01**): wrapper `{ exec(src) { bodyScans++; ... } }` e `test/unit/Hooks.test.js` (L416–434, **T07**): `receivedBlocks.push(block)` | Verificação comportamental manual: T01 valida a expectativa negativa de interação (`bodyScans === 0`, garantindo que `table.exec` não seja chamado) e T07 valida os argumentos recebidos por `provideLexer` em concorrência. |

> **Nota terminológica (Mock vs. Test Spy em Meszaros):** Na taxonomia estrita de Meszaros (5 categorias), as ocorrências listadas como *Mock* em T01, T07, T11 e T12 desempenham o papel específico de **Test Spy**, pois gravam chamadas/argumentos indiretos para validação posterior via `node:assert`, em vez de possuírem auto-verificação embutida (*expect-before-act*). Na classificação em 4 grupos adotada neste estudo, enquadram-se em **Mock** por realizarem *verificação baseada em interação*.

### 3.2 Por que o Núcleo do `marked` Dispensa Frameworks Pesados de Mocking
A análise de `package.json` confirma a ausência total de bibliotecas externas de mocking (como Sinon, Jest ou Testdouble). Três razões arquiteturais explicam essa escolha:
1. **Núcleo puro, determinístico e sem dependências de runtime:** `marked` é um compilador de texto (`string -> AST -> string`) com **zero `dependencies` em produção**. As classes `Lexer`, `Tokenizer`, `Parser`, `Renderer` e `Hooks` não acessam rede, banco de dados, sistema de arquivos nem relógio do sistema, tornando a verificação baseada em estado (comparação de AST ou HTML) naturalmente superior à verificação baseada em mocks.
2. **Arquitetura orientada a extensões (Princípio Aberto/Fechado):** a API `marked.use({ renderer, tokenizer, hooks, walkTokens, extensions })` foi desenhada para receber objetos literais JavaScript simples, permitindo injetar Stubs e Spies triviais em poucas linhas de código puro.
3. **Ferramental nativo suficiente:** para os poucos casos em que se deseja interceptar chamadas (`T11`, `T12` e wrappers de `bin.test.js`), o módulo nativo `node:test` já fornece `mock.fn()` e `mock.method()` sem introduzir dependências adicionais.

### 3.3 Tratamento de Dependências Externas e I/O em `bin.test.js`
A CLI é o único componente com I/O real. Para testá-la sem fragilidade excessiva, o projeto aplica **Injeção de Dependência** explícita: o executável `bin/marked.js` (L16) apenas invoca `main(process)`, delegando toda a lógica para `export async function main(nodeProcess)` em `bin/main.js` (L20–22, cujo próprio JSDoc registra: *"inject process so it can be mocked in tests"*). A partir dessa fronteira, `test/unit/bin.test.js` combina duas estratégias complementares:

1. **Testes isolados em memória (`testInput` + `createMocks`):** substituem `argv`, `stdin` (via callbacks `data`, `error` e `end`), `stdout.write`, `stderr.write` e `exit` por um **Fake em memória**, eliminando o custo de criar processos do SO para testar parsing de flags, mensagens de erro e fluxos de entrada padrão.
2. **Testes de integração com processos filhos e sistema de arquivos real (`execFileAsync`, `execAsync`, `mkdtemp`):** reservados para cenários que exigem semântica real do SO — drenagem de buffers grandes em pipes (`maxBuffer: 4 MiB` em **T13**), execução com `cwd` customizado após `--`, rejeição de módulos de configuração assíncronos e isolamento de processo para configurações que mutam `marked`. Arquivos temporários são isolados via `mkdtemp(resolve(tmpdir(), ...))` e sempre removidos em blocos `try ... finally`, enquanto configurações fixas residem em `test/unit/fixtures/`.
3. **Pontos de atenção identificados no isolamento de I/O:**
   - As operações de `node:fs/promises` e `os.homedir()` não são injetadas em `main()`; assim, quando `--config` não é informado, `bin/main.js` (L228–240) verifica `~/.marked.json` no diretório home real da máquina, criando risco potencial de interferência ambiental.
   - O helper `execMarked()` (`test/unit/bin.test.js`, L89–106) monta uma linha de comando shell via `execAsync` sem aspas ao redor de `${execPath}` (L97), tornando os testes do bloco `describe('exec')` suscetíveis a falhas em diretórios cujo caminho contenha espaços.

---

## 4. Resumo Executivo para Defesa Oral (Roteiro de 2 Minutos)

- **Estratégia amostral sólida:** Analisamos 18 testes distribuídos por amostragem estratificada — 15 testes de unidade proporcionalmente distribuídos por todos os 6 arquivos de `test/unit/` (2 a 3 por arquivo) e 3 testes representativos de `test/specs/` (CommonMark 0.31.2, GFM 0.29 e ReDoS) — cobrindo 37 asserções (média de ~2,1 asserções/teste).
- **Alta maturidade no núcleo do compilador:** Os testes de `Lexer`, `Parser`, `Hooks`, `instance`, `marked` e das especificações são extremamente rápidos, determinísticos, autovalidáveis e altamente coesos. O histórico Git confirma aderência exemplar ao princípio **Timely**: correções de bugs, segurança (*prototype lookup*, ReDoS) e performance entram no mesmo PR junto aos respectivos testes de regressão.
- **Uso criterioso de dublês sem frameworks externos:** Por ter arquitetura pura de compilador com zero dependências de runtime e design extensível (`marked.use`), o `marked` dispensa ferramentas como Sinon/Jest, usando funções puras (Stubs), `mock.method` nativo do `node:test` e spies manuais. Um destaque técnico relevante é que `createMocks()` em `bin.test.js`, apesar do nome, comporta-se segundo Meszaros como um **Fake em memória de `node:process`** injetado por Injeção de Dependência em `main(nodeProcess)`, validado por estado e não por `mock.calls`.
- **Principais pontos de atenção (fragilidades FIRST identificadas):**
  1. **Independência (vazamento de singleton global):** Em `marked.test.js` (`changeDefaults`, T10), `setOptions({ test: true })` polui `defaults.test` de forma irreversível porque `setOptions(getDefaults())` faz merge raso e não deleta chaves extras; em `bin.test.js` (T15), `testInput` com `--config` muta o singleton `marked` sem `beforeEach`/`afterEach` de limpeza; e em `instance.test.js` (T09), falta `afterEach` após mutar o singleton.
  2. **Velocidade e repetibilidade na CLI (`bin.test.js`):** Testes de pipe massivo (~1,7 MB em T13) e criação de subprocessos degradam o critério *Fast*; o teste de symlink com `--no-clobber` (T14) é pulado no Windows (`skip: process.platform === 'win32'`), reduzindo *Repeatable*; além disso, a CLI sem `--config` lê `~/.marked.json` real e `execMarked` não protege caminhos com espaços.
  3. **Autovalidação implícita de performance em ReDoS:** Os casos em `test/specs/redos/` (T18) validam a saída HTML funcional, mas não impõem limite explícito de tempo — a garantia formal contra backtracking exponencial depende do script complementar `npm run test:recheck`.
- **Conclusão de síntese:** Trata-se de uma suíte enxuta, idiomática e de altíssima eficácia para um compilador crítico de mercado, cujas poucas fragilidades concentram-se exatamente nas fronteiras clássicas de teste de software: **estado global (singleton)** e **I/O de sistema operacional (CLI)**.
