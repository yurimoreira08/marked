# Etapa 2 — Pirâmide de Testes

Projeto: marked, branch `trabalho-v18.2.1` (commit `3a62de19`, pacote `marked@18.2.1`).
Ambiente: Windows 11, Node `v24.14.0`.

## 1. Critério de classificação

O critério é **o que o teste exercita**, não o nome da pasta onde ele está.

| Nível | Definição | Teste de verificação |
|---|---|---|
| **Unidade** | Exercita **um único componente** (classe ou função de `src/`) chamado diretamente. A entrada é entregue ao componente e a asserção olha a saída dele. O pipeline completo `Lexer → Parser → Renderer` não é percorrido. | Dá para apontar um só módulo como "sujeito do teste". |
| **Integração** | Exercita **dois ou mais componentes reais juntos, dentro do mesmo processo**, pela API pública (`marked.parse`, `new Marked(...)`, `marked.use`, hooks) ou pela função `main()` do CLI com `process` simulado. | O resultado depende da cooperação de vários módulos. |
| **Sistema** | Executa o software **como um usuário o executaria**, atravessando uma fronteira real: processo filho do CLI (`bin/marked.js`) ou consumo dos pacotes gerados (`lib/marked.esm.js` via `require`, `lib/marked.umd.js`). | Há processo separado, arquivo ou pacote empacotado de verdade. |

Decisões que o grupo precisa saber explicar:

- **Lexer é Unidade, mesmo usando `Tokenizer` e `rules.ts` reais.** Eles fazem parte da mesma unidade
  coesa; o teste chama só `Lexer` e confere tokens.
- **Parser é Unidade.** `Parser.test.js` monta os tokens à mão e chama só `Parser`. O `Renderer`
  real é usado, mas `Lexer` não entra.
- **Os casos de `test/specs/*` são Integração.** Cada caso converte Markdown em HTML pelo
  pipeline completo, em processo.
- **Testes do CLI são divididos.** Os que chamam `main()` com `process` simulado são Integração.
  Os que sobem `node bin/marked.js` são Sistema.
- **`cjs-test.cjs` e `umd-test.js` são Sistema.** Cada um importa o artefato empacotado e faz uma
  checagem rápida (`parse('# test')` deve conter `<h1`). Contam 1 teste cada.

## 2. Resultado

| Nível | Testes | % do total |
|---|---:|---:|
| Sistema | **19** | 1,0% |
| Integração | **1791** | 93,8% |
| Unidade | **99** | 5,2% |
| **Total** | **1909** | 100% |

Gráfico: [`evidencias/etapa2/piramide.svg`](evidencias/etapa2/piramide.svg). A pirâmide é um esquema
(camadas de altura igual), com o número de testes e a origem deles em cada camada. A barra
abaixo dela mostra a proporção real, em escala linear.

### 2.1 `test/unit/*.test.js` (254 testes)

| Arquivo | Unidade | Integração | Sistema | Total |
|---|---:|---:|---:|---:|
| `Lexer.test.js` | 74 | 0 | 0 | 74 |
| `Parser.test.js` | 23 | 0 | 0 | 23 |
| `Hooks.test.js` | 0 | 33 | 0 | 33 |
| `instance.test.js` | 0 | 11 | 0 | 11 |
| `marked.test.js` | 2 | 77 | 0 | 79 |
| `bin.test.js` | 0 | 17 | 17 | 34 |
| **Subtotal** | **99** | **138** | **17** | **254** |

Os 2 testes de Unidade em `marked.test.js` são "should use the paragraph type on top level"
(só chama `lexer()`) e "should change global defaults" (só mexe em `setOptions`/`defaults`).

### 2.2 `test/specs/*` (1653 casos em 378 seções)

| Pasta | Seções | Casos | Nível |
|---|---:|---:|---|
| `commonmark` | 26 | 652 | Integração |
| `gfm` | 31 | 680 | Integração |
| `new` | 254 | 254 | Integração |
| `original` | 22 | 22 | Integração |
| `redos` | 45 | 45 | Integração |
| **Subtotal** | **378** | **1653** | |

O runner do Node mostra **2031** na Etapa 1 porque conta cada seção (378) como um teste e mais cada
caso (1653): `378 + 1653 = 2031`. Na pirâmide contamos só os casos, que são as verificações de verdade.
Os `.cjs` de `redos` entram nos 45: usam entradas hostis (por exemplo, 50 mil espaços) e conferem que o parser termina e devolve o HTML esperado. Alguns levam mais de 1 s (o mais lento no log da Etapa 1: 1265 ms).

### 2.3 Pacotes gerados

| Arquivo | Testes | Nível |
|---|---:|---|
| `test/cjs-test.cjs` | 1 | Sistema |
| `test/umd-test.js` | 1 | Sistema |

### 2.4 Conferência da soma

`254 (unit) + 1653 (specs) + 2 (cjs/umd) = 1909`. Bate com `99 + 1791 + 19 = 1909`.
O total de unit (254) também bate com a Etapa 1 (`raio-x/evidencias/etapa1/test-unit.log`: `tests 254`).

## 3. Por que a pirâmide de um compilador de Markdown é "achatada" no meio

1. **A função do sistema é uma transformação pura: texto entra, HTML sai.** A forma mais barata e
   confiável de testá-la é uma tabela de pares entrada/saída. Cada par atravessa o pipeline inteiro.
2. **A especificação já vem em forma de exemplos.** CommonMark e GFM publicam 652 e 680 exemplos
   (arquivos `.json`). Cada exemplo vira um caso de Integração sem esforço.
3. **O custo de cada caso é baixo.** A maioria roda em frações de milissegundo, sem I/O (exceções: os
   casos de `redos`). A camada de Integração aqui é tão rápida e determinística quanto uma de Unidade.
4. **Os módulos são acoplados pelo formato dos tokens.** `Lexer` e `Parser` só fazem sentido juntos
   com o `Renderer`. Isolar cada um exigiria dublês, e o valor é pequeno quando o contrato é o próprio
   HTML esperado pela especificação.
5. **A camada de Sistema é pequena porque a superfície externa é pequena.** Só existem o CLI e o
   empacotamento (ESM, CJS, UMD). Esses testes são lentos (processo filho), então são poucos.

## 4. Limitações (para a defesa)

- **Classificação automática com heurística.** O script lê o código-fonte de cada `it(...)` e procura
  chamadas (`execFileAsync`, `execMarked`, `.parse(`, `.use(`, etc.). Revisamos a lista à mão
  para `bin.test.js` (corrigiu o helper local `tokens()`) e para os 2 testes de Unidade de `marked.test.js`.
- **23 testes (4 em `instance.test.js` e 19 em `marked.test.js`) têm nome gerado em laço**, então o corpo não é
  localizado. Eles recebem o padrão do arquivo (Integração). São testes de extensões e renderers
  (`marked.use`) que passam pelo pipeline, então a escolha é coerente.
  A lista está em `classificacao-unit.tsv` (coluna `motivo`: "Corpo não localizado").
- **1 teste é pulado no Windows** (`does not follow an existing dangling symlink with --no-clobber`,
  `skip: process.platform === 'win32'`). Está contado como Integração (`bin.test.js`). Em Linux ele roda.
- **Contagem por casos de spec e não por seções.** A escolha está explicada em 2.2.
## 5. Arquivos gerados

| Arquivo | Conteúdo |
|---|---|
| `raio-x/scripts/etapa2-piramide.mjs` | Script que executa os testes e gera todos os números |
| `raio-x/evidencias/etapa2/classificacao-unit.tsv` | Os 254 testes de `test/unit`, um por linha, com nível e motivo |
| `raio-x/evidencias/etapa2/piramide.svg` | Gráfico da pirâmide |

## 6. Como reproduzir cada número

Na raiz do repositório, com a branch `trabalho-v18.2.1`:

```bash
npm ci
npm run build:esbuild
node raio-x/scripts/etapa2-piramide.mjs
```

O script faz internamente:

| Número | Como é obtido |
|---|---|
| 254 testes de unit, por arquivo, e nível | `node --test --test-reporter=junit test/unit/*.test.js`; cada `<testcase>` é um teste. O nível sai do critério da seção 1 |
| 1653 casos de spec, por pasta | `getTests()` de `@markedjs/testutils` (a mesma função de `test/run-spec-tests.js`), somando `specs.length` por seção |
| Confirmação dos 1653 | `node --test --test-reporter=junit test/run-spec-tests.js`: 1653 `<testcase>` em 378 `<testsuite>` |
| 2 testes cjs/umd | `node test/cjs-test.cjs` e `node test/umd-test.js`, código de saída 0 |

Conferência manual rápida da contagem de unit:

```bash
node --test --test-reporter=junit test/unit/*.test.js | grep -c "<testcase"   # 254
```
