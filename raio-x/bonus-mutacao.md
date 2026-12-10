# Bônus — Teste de mutação do `Marked.onError` (antes e depois dos testes da Etapa 7)

Projeto: marked, branch `trabalho-v18.2.1`. Código mutado: `src/Instance.ts`, idêntico ao commit `73d5116d`
(v18.2.1), conferido com `git diff --quiet 73d5116d -- src`. Testes: a suíte da v18.2.1; no "depois", também os 5
testes de `test/unit/onError.test.js` como entraram na Etapa 7 (commit `8c365c57`); e na rodada "proposta", o
mesmo arquivo já ajustado por este bônus com 2 asserções. Ambiente: Windows 11, Node `v22.18.0`,
StrykerJS `10.1.1`. Responsável: Yuri Moreira.

**Resultado em uma linha:** com os 5 testes da Etapa 7, o **mutation score** do `Marked.onError` subiu de
**18,75% (3 de 16 mutantes mortos) para 81,25% (13 de 16)**. A cobertura do método no "depois" é de 100% em
C0 e em C1, e mesmo assim **3 mutantes sobreviveram**. Duas asserções a mais, propostas aqui e **já incorporadas ao
`test/unit/onError.test.js`**, matam os 3 e levam o score a **100%**.

| | C0 do `onError` | C1 do `onError` | Mutation score |
| --- | ---: | ---: | ---: |
| Antes (suíte da v18.2.1) | 50,00% | 33,33% | **18,75%** (3/16) |
| Depois (+ Etapa 7) | 100,00% | 100,00% | **81,25%** (13/16) |
| Proposta (testes da Etapa 7 ajustados com 2 asserções) | 100,00% | 100,00% | **100,00%** (16/16) |

As colunas de cobertura vêm da Etapa 3 (`raio-x/evidencias/etapa3/cobertura-por-metodo.tsv`, linha 38) e da
Etapa 7 (`raio-x/evidencias/etapa7/depois-cobertura-por-metodo.tsv`, linha 38).

Como reproduzir (na raiz do repositório; cada rodada do Stryker leva uns 2 a 4 minutos):

```bash
npm ci
npm install --no-save @stryker-mutator/core@10.1.1
npx stryker run raio-x/stryker/antes.config.json
npx stryker run raio-x/stryker/depois.config.json
npx stryker run raio-x/stryker/proposta.config.json
node raio-x/scripts/bonus-mutacao.mjs
```

O Stryker grava os relatórios completos (HTML e JSON) em `reports/mutacao/<rodada>/`, que não vai para o Git
(tem 1,5 a 7 MB por rodada, porque guarda a saída inteira dos testes de cada mutante). O script lê esses JSON
e gera as tabelas de `raio-x/evidencias/bonus-mutacao/`. Rodado de novo, ele gera os mesmos arquivos byte a
byte. O HTML (`reports/mutacao/<rodada>/mutation.html`) mostra o código com cada mutante e é bom para os
slides.

## 1. O que é teste de mutação

A cobertura (Etapa 3) diz se uma linha **rodou** durante os testes. Ela não diz se algum teste **conferiu** o
que aquela linha produziu. O teste de mutação mede isso:

1. a ferramenta faz uma alteração pequena no código de produção, como trocar `true` por `false`, trocar uma
   condição por `true`, esvaziar um bloco ou trocar uma string por `""`. Cada versão alterada é um
   **mutante**;
2. para cada mutante, roda os testes;
3. se algum teste falha, o mutante foi **morto**: os testes perceberam a mudança. Se todos passam, ele
   **sobreviveu**: existe um defeito que essa suíte deixaria passar;
4. **mutation score** = mortos ÷ (mortos + sobreviventes). Quanto maior, mais os testes verificam de verdade.

Um mutante que não muda o comportamento observável é **equivalente** e nunca pode ser morto. Aqui não houve
nenhum: na rodada "proposta" todos os 16 foram mortos.

## 2. Alvo e configuração

**Alvo:** o método `Marked.onError` (`src/Instance.ts`, linhas 384 a 403), o nº 1 do ranking de pior C1 da
Etapa 3 e o método escolhido na Etapa 7. Ele é a fábrica do tratador de erro do `parse`:

```ts
private onError(silent: boolean, async: boolean) {                        // 384
  return (e: Error): string | Promise<string> => {                        // 385
    e.message += '\nPlease report this to https://github.com/markedjs/marked.';
    if (silent) {                                                         // 388
      const msg = '<p>An error occurred:</p><pre>'
        + escapeHtmlEntities(e.message + '', true)                        // 390
        + '</pre>';
      if (async) {                                                        // 392
        return Promise.resolve(msg);
      }
      return msg;
    }
    if (async) {                                                          // 398
      return Promise.reject(e);
    }
    throw e;
  };
}
```

**Ferramenta:** StrykerJS (`@stryker-mutator/core` 10.1.1). Decisões, com o motivo de cada uma:

| Decisão | Por quê |
| --- | --- |
| `mutate: ["src/Instance.ts:384-403"]` | Só as linhas do `onError`. O bônus pede a mutação "sobre o método escolhido", e assim cada rodada leva minutos, não horas |
| `testRunner: "command"` | Os testes do marked rodam sobre o pacote gerado (`lib/marked.esm.js`), não sobre o `src/`. O Stryker não tem um executor pronto para o `node:test` com build, então usa um comando qualquer: o mutante morre se o comando terminar com erro |
| `buildCommand: "npm run build:esbuild"` | O Stryker insere **todos** os mutantes no código de uma vez, cada um protegido por um `if` que só ativa o mutante cujo número está na variável de ambiente `__STRYKER_ACTIVE_MUTANT__`. Por isso basta compilar uma vez; a cada rodada ele só troca a variável |
| Comando de teste = a suíte inteira | `node --test test/run-spec-tests.js` e os arquivos de `test/unit`. No "antes", os 6 arquivos da v18.2.1; no "depois", também a cópia congelada dos testes da Etapa 7 (`raio-x/stryker/etapa7/onError.etapa7.test.js`, para o resultado continuar reproduzível depois do ajuste); na "proposta", o `test/unit/onError.test.js` oficial, já ajustado |
| `coverageAnalysis: "off"` | Com o executor por comando o Stryker não sabe qual teste passa por qual mutante, então cada mutante roda a suíte inteira (cerca de 8 s) |
| `concurrency: 1` | Os casos de ReDoS têm limite de 1 s por `parse` (Etapa 5, T18). Rodar várias suítes em paralelo disputa a CPU e pode estourar esse limite (ver seção 5) |
| `disableTypeChecks: "src/**/*.ts"` | O Stryker põe `// @ts-nocheck` no arquivo mutado. Sem restringir, ele tentava fazer isso também nos `.html` das especificações e enchia o log de avisos |
| Instalado com `npm install --no-save` | Não altera o `package.json` nem o `package-lock.json`. O marked tem zero dependências e o Stryker é só nosso, não deve ir no Pull Request do bônus |

Os três arquivos de configuração estão em `raio-x/stryker/` e só diferem na lista de arquivos de teste e na
pasta de saída.

## 3. Resultados

Os 16 mutantes, gerados pelo Stryker nas 3 rodadas (são os mesmos nas três; o script confere):

| # | Linha | Mutação | Original → mutante | Antes | Depois | Proposta |
| ---: | --- | --- | --- | :---: | :---: | :---: |
| 0 | 384 | esvazia o corpo do `onError` | `{ … }` → `{}` | **vivo** | morto | morto |
| 1 | 385 | esvazia o corpo do tratador | `{ … }` → `{}` | morto | morto | morto |
| 2 | 386 | troca a string | `'\nPlease report this…'` → `""` | **vivo** | morto | morto |
| 3 | 388 | fixa a condição | `silent` → `true` | morto | morto | morto |
| 4 | 388 | fixa a condição | `silent` → `false` | **vivo** | morto | morto |
| 5 | 388 | esvazia o bloco | `if (silent) { … }` → `{}` | **vivo** | morto | morto |
| 6 | 389 | troca a string | `'<p>An error occurred:</p><pre>'` → `""` | **vivo** | morto | morto |
| 7 | 390 | troca a string | `''` → `"Stryker was here!"` | **vivo** | morto | morto |
| 8 | 390 | inverte o booleano | `escapeHtmlEntities(…, true)` → `false` | **vivo** | **vivo** | morto |
| 9 | 391 | troca a string | `'</pre>'` → `""` | **vivo** | morto | morto |
| 10 | 392 | fixa a condição | `async` → `true` | **vivo** | morto | morto |
| 11 | 392 | fixa a condição | `async` → `false` | **vivo** | **vivo** | morto |
| 12 | 392 | esvazia o bloco | `if (async) { … }` → `{}` | **vivo** | **vivo** | morto |
| 13 | 398 | fixa a condição | `async` → `true` | morto | morto | morto |
| 14 | 398 | fixa a condição | `async` → `false` | **vivo** | morto | morto |
| 15 | 398 | esvazia o bloco | `if (async) { … }` → `{}` | **vivo** | morto | morto |

| Rodada | Mortos | Sobreviventes | Mutation score |
| --- | ---: | ---: | ---: |
| Antes | 3 | 13 | **18,75%** |
| Depois | 13 | 3 | **81,25%** |
| Proposta | 16 | 0 | **100,00%** |

Para cada mutante morto, `mutantes.tsv` lista **qual teste o matou**: o script lê a saída TAP que o Stryker
guarda de cada execução e pega os testes marcados como `not ok`.

## 4. Discussão: mutação × cobertura

### 4.1 Antes: código executado não é código verificado

Na suíte da v18.2.1, um único teste passa pelo `onError`: `should throw an error if async is set by extension`
(`test/unit/marked.test.js`), que faz `assert.throws(() => marked.parse('test', { async: false }))`. Ele
exercita o caminho `silent = false`, `async = false`, ou seja, `throw e`. É por isso que a Etapa 3 mediu
C0 = 50% e C1 = 33,33%.

Desses 16 mutantes, 8 ficam em código que esse teste executa (0, 1, 2, 3, 4, 13, 14 e 15). **Só 3 morreram**:
os que fazem o tratador **parar de lançar** (1: corpo vazio, devolve `undefined`; 3: `silent → true`, devolve
HTML; 13: `async → true`, devolve uma `Promise`). Os outros 5 sobreviveram mesmo com o código rodando:

- **Mutante 2** (apaga o aviso "Please report…") e **mutante 0** (o `onError` passa a devolver `undefined`, e
  o `parse` quebra com um `TypeError` ao chamá-lo): o teste continua passando porque `assert.throws` sem
  segundo argumento aceita **qualquer** erro. A linha roda, mas ninguém confere a mensagem.
- **Mutantes 4, 14 e 15** (`silent → false`, `async → false`, bloco do `async` vazio): trocam a condição pelo
  valor que ela já tinha nesse teste. Para percebê-los é preciso um teste com `silent: true` ou
  `async: true`, que é exatamente o resultado de decisão que faltava no C1.

### 4.2 Depois: C1 de 100% e 3 sobreviventes

Os 5 testes da Etapa 7 cobrem os 4 caminhos e conferem os valores exatos (mensagem com o aviso, HTML de erro,
escape), e mataram 10 dos 13 sobreviventes. Mas **os 3 que restaram estão em linhas que os testes executam e
em decisões cobertas nos dois sentidos**, ou seja, a cobertura não tem como apontá-los:

- **Mutantes 11 e 12** (`if (async)` dentro do `silent` vira `if (false)` ou fica vazio). No modo
  `silent + async`, o tratador passa a devolver a **string** em vez de uma `Promise`. Na versão da Etapa 7, o
  teste `should resolve with the error as html (async, silent)` fazia `assert.strictEqual(await …parse(null), ERROR_HTML)`,
  e **`await` de uma string devolve a própria string**, então o teste passa igual. É um defeito real: quem faz
  `marked.parse(src, { async: true, silent: true }).then(...)` receberia `TypeError: ... .then is not a
  function`. (O teste do modo `async` sem `silent` não tem esse problema, porque confere
  `result instanceof Promise`.)
- **Mutante 8** (`escapeHtmlEntities(…, true)` vira `false`). Com `true`, todo `&` vira `&amp;`; com
  `false`, uma entidade que já existe, como `&amp;`, é mantida. O teste de escape da Etapa 7 usava a mensagem
  `<b>"x" & y</b>`, em que o `&` não forma entidade, e os dois modos dão o mesmo resultado. Também é um
  defeito real: uma mensagem de erro com o texto `&amp;` apareceria na página como `&`.

### 4.3 Proposta: 2 asserções que matam os 3 (incorporadas)

Em vez de criar testes novos, bastou reforçar 2 dos 5 testes que a Etapa 7 escreveu em
`test/unit/onError.test.js`:

```diff
   it('should resolve with the error as html (async, silent)', async() => {
-    assert.strictEqual(await new Marked({ async: true, silent: true }).parse(null), ERROR_HTML);
+    const result = new Marked({ async: true, silent: true }).parse(null);
+
+    assert.ok(result instanceof Promise);                  // mata os mutantes 11 e 12
+    assert.strictEqual(await result, ERROR_HTML);
   });

   it('should escape html in the silent error message', () => {
     const renderer = {
       heading() {
-        throw new Error('<b>"x" & y</b>');
+        throw new Error('<b>"x" & y</b> &amp;');           // mata o mutante 8
       },
     };
     assert.strictEqual(
       new Marked({ silent: true, renderer }).parse('# title'),
-      '<p>An error occurred:</p><pre>&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;' + REPORT + '</pre>',
+      '<p>An error occurred:</p><pre>&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt; &amp;amp;' + REPORT + '</pre>',
     );
   });
```

- A primeira mudança confere o **tipo** do retorno antes do `await`, como o teste do modo `async` sem
  `silent` já fazia.
- A segunda põe na mensagem uma entidade já pronta (`&amp;`), o único caso em que o escape com e sem
  `encode` dão resultados diferentes.

O arquivo continua com 5 testes, nenhum código de produção mudou, e a cobertura do `onError` continua 100% em
C0 e C1. Só que agora os testes conferem o que antes só executavam. Com o ajuste, o score vai a **100%**
(16/16), e `mutantes.tsv` mostra que os mutantes 8, 11 e 12 passaram a ser mortos exatamente por esses 2
testes. O ajuste também pode ir no Pull Request do bônus.

### 4.4 Conclusão

| Medida | Antes | Depois |
| --- | --- | --- |
| C1 do `onError` | 33,33% | 100% |
| Mutation score | 18,75% | 81,25% |

1. **Cobertura alta é necessária, mas não suficiente.** No "depois" o C1 é 100% e 3 defeitos reais ainda
   passariam. É o mesmo ponto da Etapa 3 (`_Tokenizer.paragraph` com C0 de 100% e C1 de 50%), um nível acima:
   C0 alto não garante C1 alto, e C1 alto não garante testes que verificam.
2. **Os sobreviventes apontam asserções fracas, não linhas sem teste:** `assert.throws` sem conferir a
   mensagem, `await` que esconde se o retorno é uma `Promise`, e um dado de teste que não distingue os dois
   modos de escape.
3. **A melhora veio de asserções sobre valores exatos.** Os testes novos conferem a mensagem completa e o
   HTML completo, e por isso mataram de uma vez os mutantes de string (2, 6, 7, 9), que nenhum teste antigo
   percebia.

## 5. Estabilidade e ameaças à validade

**Uma morte falsa na primeira execução.** Na primeira rodada "antes" o Stryker deu 4 mortos (25%), e não 3:
o mutante 11 apareceu como morto. Isso era impossível, porque ele sobreviveu no "depois", cuja suíte contém
a do "antes". A saída guardada pelo Stryker mostra o motivo: quem falhou foi o caso de especificação
`quadratic_inline_masking[2]`, de `test/specs/redos/`, que reprova quando o `parse` passa de 1 s. Esse caso
não passa pelo `onError`; ele estourou o tempo por disputa de CPU. É o mesmo caso apontado na Etapa 5 (T18,
"Repeatable parcial") e na Etapa 3 (estourou o limite com a cobertura ligada).

Medidas tomadas:

- `concurrency: 1` em todas as rodadas;
- a rodada "antes" foi repetida: nas execuções 2 e 3 e na final o resultado foi 3 mortos (1, 3 e 13);
- todas as rodadas foram executadas duas vezes (primeira versão da configuração e final), com os mesmos
  mortos;
- o script marca, na tabela de estabilidade, qualquer mutante morto por um caso de especificação, que nunca
  passa pelo `onError`.

| Rodada | Execução | Mortos | Score | Falha fora do alvo |
| --- | --- | ---: | ---: | --- |
| antes | primeira versão, execução 1 | 4 | 25,00% | mutante 11: `quadratic_inline_masking[2]` |
| antes | primeira versão, execuções 2 e 3 | 3 | 18,75% | — |
| antes | final | 3 | 18,75% | — |
| depois | primeira versão e final | 13 | 81,25% | — |
| proposta | primeira versão e final | 16 | 100,00% | — |

A "primeira versão" da configuração só difere da final no `disableTypeChecks` (seção 2). As execuções 2 e 3
do "antes" usaram uma cópia do `antes.config.json` que só mudava a pasta de saída. Os caminhos dos relatórios
nos logs da primeira versão foram ajustados para a pasta em que os relatórios estão guardados.

Na primeira repetição do "depois" com a configuração final, o mutante 9 (troca `'</pre>'` por `""`) deu
**timeout** em vez de morto (51 s, com a máquina lenta: a execução inicial levou 14 s, contra 7 a 11 s nas
outras). Uma troca de string não trava o código, e o Stryker conta timeout como detectado, então o score foi o
mesmo (81,25%). A rodada foi repetida e deu 13 mortos; o log da execução com timeout está guardado
(`stryker-depois-execucao-com-timeout.log`).

Na primeira versão da configuração, a rodada "proposta" usava um arquivo separado com 2 testes novos, que
foi trocado pelo ajuste dos testes existentes (seção 4.3). Os mutantes mortos foram os mesmos.

**Outras limitações:**

- **O score é do método, não do projeto.** Só o `onError` foi mutado. Mutar o `src/` inteiro com o executor
  por comando levaria horas (cada mutante roda a suíte toda), e o bônus pede o método escolhido.
- **O Stryker usa o próprio catálogo de mutações.** No `onError` ele gerou 4 tipos (bloco vazio, condição
  fixa, troca de string, inversão de booleano). Não há operadores aritméticos ou de comparação no método, e
  por isso eles não aparecem.
- **Sem análise de cobertura por teste,** o Stryker não diz sozinho qual teste matou cada mutante; isso foi
  obtido pelo script, lendo a saída TAP de cada execução.

## 6. Arquivos

| Arquivo | Conteúdo |
| --- | --- |
| `raio-x/stryker/antes.config.json`, `depois.config.json`, `proposta.config.json` | Configuração de cada rodada |
| `raio-x/stryker/etapa7/onError.etapa7.test.js` | Cópia congelada dos 5 testes da Etapa 7 (commit `8c365c57`), usada só na rodada "depois" |
| `test/unit/onError.test.js` | Os testes da Etapa 7 com as 2 asserções do bônus (seção 4.3) |
| `raio-x/scripts/bonus-mutacao.mjs` | Lê os JSON do Stryker e gera as tabelas |
| `raio-x/evidencias/bonus-mutacao/mutantes.tsv` | Cada mutante: linha, mutação, original e mutante, status nas 3 rodadas e os testes que o mataram |
| `raio-x/evidencias/bonus-mutacao/execucoes.tsv` | Todas as execuções, com os mortos e as falhas fora do alvo |
| `raio-x/evidencias/bonus-mutacao/tabelas.md`, `resumo.json` | Tabelas e totais gerados pelo script |
| `raio-x/evidencias/bonus-mutacao/stryker-*.log` | Saída do Stryker em cada rodada final (com o diff de cada sobrevivente) |
| `raio-x/evidencias/bonus-mutacao/primeira-versao/` | Logs das execuções anteriores, incluindo a da morte falsa |
