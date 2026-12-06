# Etapa 4 — Métricas de Projeto (LCOM, CBO e CC)

Projeto: marked, branch `trabalho-v18.2.1`. Código medido: `src/` e `tsconfig.json` idênticos ao commit
`73d5116d` (`chore(release): 18.2.1`, pacote `marked@18.2.1`); conferido pelo próprio script com
`git diff --quiet 73d5116d -- src tsconfig.json` (campo `srcIgualA73d5116d: true` em `resumo.json`).
Ambiente: Windows 11, Node `v22.18.0`, TypeScript `6.0.3`, ESLint `10.15.0`.

**Resultado em uma linha:** a classe mais acoplada é o `_Tokenizer` (CBO = 35), a menos coesa pelo LCOM é o
`_Renderer` (LCOM = 176 de 231 pares) e o método mais complexo é o `_Tokenizer.list` (CC = 49). Das 133
funções e métodos, 11 passam do limite de 10 sugerido por McCabe.

Como reproduzir (na raiz do repositório, leva alguns segundos):

```bash
npm ci
node raio-x/scripts/etapa4-metricas.mjs
```

O script não executa os testes nem altera `src/` ou `lib/`: ele só lê o código. Rodado várias vezes, gerou
os mesmos arquivos byte a byte. Ao rodar, o Node mostra o aviso `ExperimentalWarning` sobre
`stripTypeScriptTypes` (usado na comparação com o ESLint, seção 5). É esperado e não afeta o resultado.

## 1. Definições usadas

Seguimos as definições do livro **Engenharia de Software Moderna** (Marco Tulio Valente), capítulo 5,
seção 5.7 "Métricas de Código Fonte" (https://engsoftmoderna.info/cap5.html):

| Métrica | Definição do livro | Observações do livro |
|---|---|---|
| **LCOM** | "LCOM(C) é o número de pares de métodos — dentre todos os possíveis pares de métodos de C — que não usam atributos em comum, isto é, a interseção deles é vazia." M(C) são os pares não ordenados de métodos; A(f) é o "conjunto de atributos da classe que são acessados por um método f". | "Para cálculo de LCOM não são considerados métodos construtores e getters/setters." É a versão **LCOM1** (Chidamber e Kemerer); o livro pede para deixar claro qual versão foi usada. Quanto maior, **menos** coesa. |
| **CBO** | "Dada uma classe A, CBO conta o número de classes das quais A depende." A depende de B quando: chama um método de B; acessa um atributo público de B; herda de B; declara variável local, parâmetro ou tipo de retorno do tipo B; captura ou levanta exceção do tipo B; cria um objeto do tipo B. | "A definição de CBO não distingue as classes das quais uma classe depende": uma classe da biblioteca (o exemplo do livro é `String`) conta igual a uma do sistema. |
| **CC** | "CC = número de comandos de decisão em uma função + 1", "onde comandos de decisão podem ser `if`, `while`, `case`, `for`, etc." | O menor valor é 1. "Um limite superior razoável, mas não mágico para CC é 10" (McCabe). |

## 2. Unidades de análise

O enunciado pede as métricas "para as classes (ou unidades equivalentes)". O marked mistura as duas formas:

| Arquivo(s) | Unidade | Justificativa |
|---|---|---|
| `Lexer.ts`, `Tokenizer.ts`, `Parser.ts`, `Renderer.ts`, `TextRenderer.ts`, `Hooks.ts`, `Instance.ts` | a **classe** do arquivo (`_Lexer`, `_Tokenizer`, `_Parser`, `_Renderer`, `_TextRenderer`, `_Hooks`, `Marked`) | São classes TypeScript de verdade, com atributos e métodos. |
| `helpers.ts`, `rules.ts`, `defaults.ts`, `marked.ts` | o **módulo ES** (o arquivo) | Não têm classe: exportam funções e constantes. Um módulo ES é carregado uma única vez e guarda estado próprio nas variáveis de nível superior, como uma classe com uma só instância. Por isso, no LCOM, as **funções de nível superior** fazem o papel de métodos e as **variáveis de nível superior** que não guardam uma função fazem o papel de atributos. |
| `Tokens.ts`, `MarkedOptions.ts` | **fora** do LCOM e da CC | Só declaram tipos (`interface`, `type`, `namespace` só com tipos). O script confere isso: não há nenhum comando executável neles. Sem métodos nem atributos, não há LCOM; sem funções, não há CC. Os tipos declarados neles **contam** como dependências no CBO de quem os usa (por exemplo, `Tokens.Heading` é um tipo do qual o `_Renderer` depende). |

Funções de nível superior dentro dos arquivos de classe (por exemplo, `isLabelEndInsideToken` em
`Tokenizer.ts` e `pushValues` em `Instance.ts`) aparecem na tabela de CC, mas não entram no LCOM nem no CBO
da classe, porque não são membros dela.

## 3. Como as métricas foram calculadas

O script `raio-x/scripts/etapa4-metricas.mjs` lê `src/` com o compilador do TypeScript (já dependência de
desenvolvimento do projeto) e usa o **verificador de tipos** para saber a que declaração cada nome se
refere, inclusive através de `import`. Assim, `this.renderer.heading(token)` é reconhecido como uma chamada
ao método `heading` da classe `_Renderer`, e `token.depth` como o acesso a um atributo do tipo
`Tokens.Heading`.

Decisões de tradução de cada definição para TypeScript:

**LCOM**

- **Métodos:** os métodos da classe com corpo, estáticos e privados (`#maskBlocks`) incluídos. Assinaturas
  de sobrecarga (`blockTokens(src: string, tokens?: Token[]): Token[];`) não são métodos: somem no
  JavaScript gerado.
- **Excluídos, como manda o livro:** os construtores; os acessores `get`/`set` (`_Lexer.get rules`); e o
  método `Marked.setOptions`, que é um setter pelo nome e pelo corpo (só atribui `this.defaults`). A lista
  de excluídos de cada classe está em `lcom.tsv`.
- **Atributos:** os campos declarados na classe (de instância e estáticos).
- **A(f):** os atributos da classe que aparecem no corpo de f, por `this.x`, por `Classe.x` (estáticos) ou
  dentro de funções anônimas que f contém.
- O conjunto A(f) de cada método está em `lcom-atributos-por-metodo.tsv`, e todos os pares, com os
  atributos em comum, em `lcom-pares.tsv`. Assim, qualquer valor da tabela pode ser conferido à mão.

**CBO**

- Cada nome usado no corpo da classe (ou do módulo) é resolvido até a sua declaração. Ela vira uma
  dependência quando é uma classe, interface ou tipo (`Tokens.Heading`, `MarkedOptions`, `RegExp`), um
  membro de uma classe ou interface (conta a dona), ou uma função ou constante de outro módulo do marked
  (conta o módulo, por exemplo `helpers.ts`). Isso cobre as situações do livro: chamada de método, acesso
  a atributo, herança, tipo declarado de variável/parâmetro/retorno e `new`. O primeiro motivo encontrado
  e a linha de cada dependência estão em `cbo-dependencias.tsv`.
- **Não contam:** a própria unidade; parâmetros, variáveis locais e parâmetros de tipo (`ParserOutput`); os
  tipos primitivos (`string`, `number`, `boolean`), que não são classes, como `int` em Java (já chamar um
  método numa string, como `src.trim()`, conta `String`, porque "A chama um método de B"); os tipos
  utilitários do TypeScript (`Exclude`, `Record`), que são operações sobre tipos e não existem em tempo de
  execução; e o `import`/`export ... from` em si (conta o uso, não a importação).
- **Biblioteca padrão:** conta, como manda o livro. O TypeScript separa a classe do seu construtor
  (`Object`/`ObjectConstructor`, `Promise`/`PromiseConstructor`) e o resultado de `regex.exec()`
  (`RegExpExecArray`) de `Array`; em JavaScript cada par é uma classe só, e foi contado uma vez.
- **Propriedade lida numa união de tipos** (`token.type` com `token: MarkedToken`): não aponta para nenhum
  tipo da união em particular e não é contada; a dependência real é a própria união (`MarkedToken`),
  contada onde ela é declarada.
- `catch (e)` em TypeScript não declara tipo, então "captura exceção do tipo B" não aparece; "levanta
  exceção do tipo B" aparece como `new Error(...)`.

**CC**

- **Comandos de decisão (CC do livro):** `if` (cada `else if` é outro `if`), `while`, `do ... while`,
  `for`, `for ... in`, `for ... of` e cada `case` de um `switch` (o `default` não). É a lista do livro.
- Uma função anônima (callback, IIFE) conta dentro da função nomeada que a contém, porque o livro mede "o
  código de uma função ou método". Uma função nomeada declarada dentro de outra aparece com o nome das
  duas, como `Marked.parseMarkdown › parse`.
- Métodos estáticos com o mesmo nome de um método de instância são funções diferentes e aparecem
  separados (`_Parser.parse (estático)` e `_Parser.parse`).
- Para a discussão da seção 5, o script também calcula a **CC estendida**, que soma os operadores que
  desviam o fluxo (`?:`, `&&`, `||`, `??`, `&&=`/`||=`/`??=` e `catch`, os mesmos contados como decisão no
  C1 da Etapa 3), e a **CC no critério do ESLint**.

## 4. Resultados

### 4.1 LCOM

![LCOM por classe/módulo](evidencias/etapa4/lcom.svg)

| Unidade | Tipo | Métodos | Atributos | Pares | LCOM |
| --- | --- | ---: | ---: | ---: | ---: |
| `_Renderer` | classe | 22 | 2 | 231 | **176** |
| `helpers.ts` | módulo | 15 | 2 | 105 | **99** |
| `_TextRenderer` | classe | 10 | 1 | 45 | **35** |
| `_Lexer` | classe | 12 | 5 | 66 | **34** |
| `_Hooks` | classe | 6 | 4 | 15 | **14** |
| `_Parser` | classe | 4 | 3 | 6 | **5** |
| `Marked` | classe | 6 | 10 | 15 | **5** |
| `rules.ts` | módulo | 3 | 79 | 3 | **3** |
| `defaults.ts` | módulo | 2 | 1 | 1 | **1** |
| `_Tokenizer` | classe | 24 | 3 | 276 | **0** |
| `marked.ts` | módulo | 4 | 8 | 6 | **0** |

Leitura:

- **`_Tokenizer` tem LCOM = 0**, mesmo sendo a maior classe (24 métodos). Todos os 24 métodos usam o
  atributo `this.rules` (as expressões regulares), então todo par tem pelo menos um atributo em comum. Pelo
  critério do livro, é uma classe coesa: todos os métodos trabalham sobre o mesmo conjunto de regras.
- **`_Renderer` tem o maior LCOM (176 de 231 pares).** 11 métodos usam `this.parser` e os outros 11
  (`space`, `code`, `html`, `def`, `hr`, `list`, `checkbox`, `table`, `tablerow`, `codespan`, `br`) não
  usam atributo nenhum: recebem um token e devolvem uma string. Cada par "usa `parser`" × "não usa nada" e
  cada par entre dois que não usam nada conta (11 × 11 + 55 = 176). O atributo `options` não é usado por
  nenhum método.
- **Isso não quer dizer que o `_Renderer` esteja mal projetado.** Ele é coeso no sentido de ter uma única
  responsabilidade (gerar HTML para cada tipo de token), mas o LCOM1 só enxerga atributos em comum. Métodos
  sem estado (funções puras) sempre formam pares disjuntos, e chamadas entre métodos (o `list` chama
  `this.listitem`) não contam. É uma limitação conhecida do LCOM1, e por isso o livro avisa que existem
  versões alternativas (LCOM2, LCOM3...).
- O mesmo vale para `helpers.ts` (99 de 105): é um módulo de utilidades, e 10 das 15 funções não usam
  nenhuma variável do módulo. Já o `_Hooks` (14 de 15) tem 4 métodos que só devolvem a entrada
  (`preprocess`, `postprocess`, `processAllTokens`, `emStrongMask`): são pontos de extensão que o usuário
  substitui por `marked.use({ hooks })`.
- **`Marked` (5 de 15):** 5 dos 6 métodos usam `this.defaults`; só o `onError` não usa atributo nenhum (é a
  fábrica do tratador de erro). Os 5 pares com ele são os 5 do LCOM.
- **`_Lexer` (34 de 66):** os métodos estáticos `lex` e `lexInline` só criam uma instância nova e não usam
  atributos, então formam par disjunto com todos os outros; e o `infiniteLoopError` só usa `options`.

### 4.2 CBO

![CBO por classe/módulo](evidencias/etapa4/cbo.svg)

| Unidade | Tipo | CBO | Do marked | Da biblioteca |
| --- | --- | ---: | ---: | ---: |
| `_Tokenizer` | classe | **35** | 31 | 4 |
| `_Renderer` | classe | **31** | 29 | 2 |
| `Marked` | classe | **28** | 22 | 6 |
| `_Lexer` | classe | **21** | 13 | 8 |
| `marked.ts` | módulo | **14** | 13 | 1 |
| `_Parser` | classe | **12** | 8 | 4 |
| `_TextRenderer` | classe | **12** | 12 | 0 |
| `helpers.ts` | módulo | **8** | 3 | 5 |
| `_Hooks` | classe | **7** | 6 | 1 |
| `rules.ts` | módulo | **6** | 3 | 3 |
| `defaults.ts` | módulo | **1** | 1 | 0 |

Leitura:

- **A maior parte do acoplamento é com os tipos de token.** Das 31 dependências do `_Renderer`, 24 são
  tipos de `Tokens.ts` (`Tokens.Heading`, `Tokens.Paragraph`...): um por método de renderização, mais os
  tipos internos de lista e tabela (`Tokens.ListItem`, `Tokens.TableRow`, `Tokens.TableCell`). O
  `_Tokenizer` cria quase todos eles. São interfaces só de dados, sem comportamento, que mudam pouco: o CBO conta essas dependências
  igual às outras, e o livro alerta que a métrica "não distingue" dependências estáveis de instáveis.
- **`Marked` é o orquestrador** e o único que depende de todas as outras classes: `_Lexer`, `_Parser`,
  `_Renderer`, `_TextRenderer`, `_Tokenizer` e `_Hooks`, além dos tipos de extensão
  (`MarkedExtension`, `RendererExtension`, `TokenizerExtension`...). É o ponto em que uma mudança em
  qualquer classe pode ter efeito, e é um candidato natural para a Etapa 6 (testabilidade).
- **`defaults.ts` (CBO = 1)** depende só de `MarkedOptions`; `rules.ts`, `helpers.ts` e `_Hooks` ficam abaixo
  de 10.
- A coluna "da biblioteca" mostra o que o livro manda contar e que costuma ficar de fora em outras
  ferramentas: `RegExp`, `String`, `Array`, `Error`, `Set`, `Promise`, `Math`, `Console`...

### 4.3 Complexidade ciclomática

![Ranking de CC](evidencias/etapa4/cc-ranking.svg)

| # | Função/método | Arquivo:linha | CC (livro) | CC (estendida) | CC (ESLint) |
| ---: | --- | --- | ---: | ---: | ---: |
| 1 | `_Tokenizer.list` | `src/Tokenizer.ts:374` | **49** | 75 | 78 |
| 2 | `_Lexer.#tokenizeInlines` | `src/Lexer.ts:415` | **32** | 41 | 48 |
| 3 | `_Lexer.blockTokens` | `src/Lexer.ts:124` | **29** | 44 | 55 |
| 4 | `Marked.use` | `src/Instance.ts:111` | **28** | 37 | 37 |
| 5 | `_Tokenizer.emStrong` | `src/Tokenizer.ts:984` | **18** | 51 | 52 |
| 6 | `_Parser.parse` | `src/Parser.ts:43` | **17** | 20 | 22 |
| 7 | `_Parser.parseInline` | `src/Parser.ts:130` | **16** | 19 | 22 |
| 8 | `_Tokenizer.blockquote` | `src/Tokenizer.ts:240` | **15** | 26 | 33 |
| 9 | `_Tokenizer.link` | `src/Tokenizer.ts:877` | **15** | 24 | 24 |
| 10 | `Marked.parseMarkdown › parse` | `src/Instance.ts:318` | **11** | 25 | 25 |
| 11 | `_Tokenizer.del` | `src/Tokenizer.ts:1126` | **11** | 20 | 21 |
| 12 | `_Tokenizer.table` | `src/Tokenizer.ts:735` | **10** | 11 | 12 |
| 13 | `splitCells` | `src/helpers.ts:61` | **9** | 11 | 12 |
| 14 | `isLabelEndInsideToken` | `src/Tokenizer.ts:109` | **9** | 10 | 10 |
| 15 | `Marked.walkTokens` | `src/Instance.ts:64` | **9** | 9 | 11 |

Distribuição das 133 funções e métodos (CC do livro): **65 têm CC = 1** (nenhuma decisão), 49 têm CC de 2
a 5, 8 têm de 6 a 10 e **11 passam de 10**. Mediana 2, média 3,92, máximo 49. Com a CC estendida, 15
passam de 10. A lista completa, com a contagem de cada tipo de decisão, está em `cc-funcoes.tsv`.

Leitura:

- **A complexidade se concentra no parsing.** 9 dos 11 métodos acima de 10 estão no `_Tokenizer`, no `_Lexer`
  ou no `_Parser`. O restante do código é simples: metade das funções não tem decisão nenhuma.
- **`_Tokenizer.list` (CC = 49)** reconhece listas, a construção mais irregular do Markdown (marcadores,
  numeração, indentação, itens soltos ou juntos, listas de tarefa). Só nele há 40 `if`, 3 `while`, 2 `for`
  e 3 `for ... of`. É quase 5 vezes o limite de 10 do livro.
- **`_Parser.parse` e `_Parser.parseInline`** têm CC alta por causa de um `switch` com um `case` por tipo de
  token, que é o jeito natural de despachar cada token para o `Renderer`. É complexidade "larga" (muitos
  caminhos simples), diferente da "funda" do `list`.
- **`_Tokenizer.emStrong` mostra a diferença entre as variantes:** CC 18 pelo livro e 51 na estendida,
  porque a lógica de negrito e itálico é feita quase toda com `&&` e `||` dentro das condições.
- **Relação com a Etapa 3:** os métodos mais complexos são também muito testados. `_Tokenizer.list` tem C1
  de 93,24%, `_Lexer.blockTokens` 93,02%, `_Tokenizer.blockquote` 98,00%. Os menos cobertos do ranking
  são `_Parser.parse` e `_Parser.parseInline` (C1 entre 84% e 86%), que já eram candidatos da Etapa 7.

## 5. Comparação com uma ferramenta pronta: ESLint (Regra 6)

A regra `complexity` do ESLint (versão 10.15.0, já instalada no projeto) mede a complexidade ciclomática,
mas com **outra definição**. Lendo o código da regra (`node_modules/eslint/lib/rules/complexity.js`), ela
soma 1 para cada:

| Construção | Livro (comandos) | CC estendida | ESLint |
| --- | :---: | :---: | :---: |
| `if`, `while`, `do`, `for`, `for-in`, `for-of`, `case` | ✔ | ✔ | ✔ |
| `?:`, `&&`, `\|\|`, `??`, `&&=`/`\|\|=`/`??=` | – | ✔ | ✔ |
| `catch` | – | ✔ | ✔ |
| parâmetro com valor padrão (`block = this.block`) | – | – | ✔ |
| encadeamento opcional (`a?.b`, `f?.()`) | – | – | ✔ |

Além disso, o ESLint mede **cada função separadamente**, inclusive as anônimas e os inicializadores de
campo de classe, enquanto este relatório soma as anônimas na função nomeada que as contém.

**Divergências de definição:**

1. **Operadores lógicos e ternário.** O livro fala em "comandos de decisão" e lista comandos (`if`,
   `while`, `case`, `for`). `&&`, `||`, `??` e `?:` são expressões, mas também criam caminhos alternativos
   no grafo de fluxo de controle, que é a base da definição original de McCabe. Por isso mostramos as duas
   contagens. A diferença pode ser grande: `_Tokenizer.emStrong` vai de 18 para 51.
2. **Parâmetro padrão e `?.`.** O ESLint conta esses dois porque cada um esconde um desvio (`x = x ===
   undefined ? padrão : x`, `a == null ? undefined : a.b`). Nem o livro nem a CC estendida os contam.
3. **Granularidade.** No ESLint, um método com um callback vira duas medidas separadas. Aqui o callback
   conta dentro do método. Exemplo: no ESLint, `Marked.onError` tem CC 1 (ele só devolve uma função) e a
   função devolvida tem CC 4 (os três `if` de `silent` e `async`); aqui, as duas somam CC 4 no
   `Marked.onError`.

**Validação do script com o ESLint.** O script também calcula a CC no critério do ESLint e compara com a
saída real dele, função por função. Como o ESLint não lê TypeScript sem um parser extra (não instalado no
projeto), os tipos são apagados com `stripTypeScriptTypes` do próprio Node, que **mantém as linhas e
colunas**. Resultado: **176 funções e inicializadores comparados, 0 divergências**
(`cc-comparacao-eslint.tsv`). Ou seja, a contagem de decisões do script é a mesma do ESLint quando se usa a
mesma definição, e as diferenças entre as colunas da tabela 4.3 vêm só da definição.

A primeira versão do script apontou 6 divergências. Eram as assinaturas de sobrecarga do TypeScript, que o
script contava como funções e o ESLint (corretamente) não via, porque somem ao apagar os tipos. Corrigido
isso, o LCOM do `_Lexer` também mudou, de 59 de 91 pares para 34 de 66, porque o `blockTokens` estava sendo
contado como 3 métodos.

## 6. Limitações e decisões que o grupo precisa saber explicar

- **LCOM1 penaliza métodos sem estado.** Um método que não usa atributo nenhum forma par disjunto com todos
  os outros. Isso explica o `_Renderer` e o `helpers.ts` no topo, e não indica falta de responsabilidade
  única.
- **Getters e setters pelo nome.** O TypeScript tem acessores `get`/`set` de verdade, e esses foram
  excluídos. Além deles, só o `Marked.setOptions` foi excluído, por ser um setter (só atribui
  `this.defaults`). Se ele entrasse, o LCOM do `Marked` passaria de 5 (de 15 pares) para 6 (de 21): ele
  usa `defaults` como os outros, e só o par com o `onError` seria disjunto.
- **Módulo como classe.** Em `rules.ts`, quase tudo são constantes (79 "atributos": as expressões
  regulares) e só 3 funções, então o LCOM de um módulo diz pouco. Ele foi calculado para seguir o enunciado,
  mas a leitura principal é a das classes.
- **CBO conta tipos de dados.** Interfaces só de dados (`Tokens.*`, `MarkedOptions`) contam como classes,
  como as interfaces no exemplo do livro (`implements T2`). Sem elas, o CBO do `_Renderer` cairia de 31
  para 6 (`_Parser`, `Array`, `String`, `defaults.ts`, `helpers.ts` e `rules.ts`).
- **Funções auxiliares fora da classe** (`isLabelEndInsideToken`, `pushValues`...) não entram no LCOM nem no
  CBO da classe do mesmo arquivo, mas aparecem na tabela de CC.
- **CBO só por declaração.** Uma variável local sem tipo escrito (`const cap = regex.exec(src)`) não conta
  o tipo inferido; conta o que ela faz (aqui, chamar `RegExp.exec`). O livro fala em "declarar" uma
  variável do tipo B.

## 7. Arquivos gerados (`raio-x/evidencias/etapa4/`)

| Arquivo | Conteúdo |
|---|---|
| `lcom.tsv` | LCOM por classe/módulo, com métodos, atributos, pares e o que foi excluído |
| `lcom-atributos-por-metodo.tsv` | o conjunto A(f) de cada método |
| `lcom-pares.tsv` | todos os pares de métodos, com os atributos em comum e se contam no LCOM |
| `cbo.tsv` | CBO por classe/módulo, separando dependências do marked e da biblioteca |
| `cbo-dependencias.tsv` | cada dependência, com o primeiro motivo (tipo, chamada, acesso, `new`, herança), a linha e o trecho |
| `cc-funcoes.tsv` | CC de cada uma das 133 funções/métodos nas três variantes, com a contagem por tipo de decisão |
| `cc-comparacao-eslint.tsv` | a comparação com o ESLint, função por função |
| `lcom.svg`, `cbo.svg`, `cc-ranking.svg` | os gráficos da seção 4 |
| `tabelas.md` | as tabelas em Markdown, geradas pelo script |
| `resumo.json` | totais, versões das ferramentas, conferência do commit, ranking e resultado da comparação |

Script: [`raio-x/scripts/etapa4-metricas.mjs`](scripts/etapa4-metricas.mjs).
