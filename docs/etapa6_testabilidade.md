# Etapa 6 — Análise de Testabilidade (`marked` v18.2.1)

Base: `marked` v18.2.1 (commit `73d5116d`), branch `trabalho-v18.2.1`.  
Escopo: acoplamento de instanciação interna no núcleo do compilador (`src/Parser.ts`, com paralelo em `src/Lexer.ts`), mantendo a análise distinta da Etapa 7 (`Marked.onError` em `src/Instance.ts`).

---

## 1. Escolha do Trecho de Produção e Contexto

No pipeline do `marked`, o módulo `Parser` (`src/Parser.ts`, exportado como `Parser` em `src/marked.ts`) é responsável por percorrer a árvore de tokens (AST) gerada pelo `Lexer` e despachar cada nó para o renderizador correspondente, além de resolver extensões de renderização e tratar tipos de token desconhecidos.

A classe `_Parser` foi escolhida como foco principal desta etapa por concentrar o caso mais evidente de instanciação rígida de colaboradores concretos no núcleo do compilador. Seu construtor, em **`src/Parser.ts` (linhas 1–22)**, apresenta o seguinte código exato na versão `v18.2.1`:

```ts
// src/Parser.ts (linhas 1–22)
import { _Renderer } from './Renderer.ts';
import { _TextRenderer } from './TextRenderer.ts';
import { _defaults } from './defaults.ts';
import type { MarkedToken, Token, Tokens } from './Tokens.ts';
import type { MarkedOptions } from './MarkedOptions.ts';

/**
 * Parsing & Compiling
 */
export class _Parser<ParserOutput = string, RendererOutput = string> {
  options: MarkedOptions<ParserOutput, RendererOutput>;
  renderer: _Renderer<ParserOutput, RendererOutput>;
  textRenderer: _TextRenderer<RendererOutput>;
  constructor(options?: MarkedOptions<ParserOutput, RendererOutput>) {
    this.options = options || _defaults;
    this.options.renderer = this.options.renderer || new _Renderer<ParserOutput, RendererOutput>();
    this.renderer = this.options.renderer;
    this.renderer.options = this.options;
    this.renderer.parser = this;
    this.textRenderer = new _TextRenderer<RendererOutput>();
    this.textRenderer.parser = this;
  }
```

Três detalhes estruturais chamam atenção nesse construtor:
1. **Instanciação direta de `_Renderer` com mutação de `options` (linhas 15–16):** quando `options.renderer` não é informado, o construtor cria `new _Renderer()` e atribui essa instância diretamente em `this.options.renderer`. Se `options` for omitido (`new Parser()`), `this.options` referencia o objeto global `_defaults` (`src/defaults.ts:21`), mutando estado compartilhado entre instâncias.
2. **Instanciação totalmente rígida de `_TextRenderer` (linha 20):** a interface `MarkedOptions` (`src/MarkedOptions.ts:117–155`) define `renderer` (linha 128) e `tokenizer` (linha 133), mas **não possui campo para `textRenderer`**. Consequentemente, `new _TextRenderer()` é sempre instanciado sem qualquer ponto de substituição na construção.
3. **Acoplamento bidirecional na construção (linhas 18–19 e 21):** o construtor injeta referências de volta (`this.renderer.options = this.options`, `this.renderer.parser = this` e `this.textRenderer.parser = this`), criando uma dependência mútua imediata entre `_Parser`, `_Renderer` e `_TextRenderer`.

O mesmo padrão arquitetural se repete na classe irmã **`_Lexer` (`src/Lexer.ts`, linhas 32–70)**. No construtor de `_Lexer`, o atributo `private tokenizer` (linha 32) recebe `this.options.tokenizer || new _Tokenizer()` (linha 39) — também mutando `this.options` (e `_defaults` quando `options` é omitido) —, estabelece a referência circular `this.tokenizer.lexer = this` (linha 42) e monta internamente o conjunto concreto de expressões regulares em `this.tokenizer.rules = rules` (linhas 52–69). Além disso, em `blockTokens` (`src/Lexer.ts:135–136`), `_Lexer` chega a verificar identidade direta contra a classe concreta (`this.tokenizer.paragraph === _Tokenizer.prototype.paragraph`).

---

## 2. Diagnóstico de Testabilidade e Princípios de Projeto

### 2.1 Por que o trecho dificulta o teste unitário isolado
Do ponto de vista de testes automatizados, o construtor atual de `_Parser` impede isolar a unidade sob teste de forma limpa pelos seguintes motivos:

- **Testes de unidade viram testes de integração implícitos:** sempre que se executa `new Parser()` — exatamente como faz o helper `expectHtml` em `test/unit/Parser.test.js` (linhas 6–11) —, o código real de `_Renderer` (`src/Renderer.ts`) e de `_TextRenderer` (`src/TextRenderer.ts`) executa junto. Ao chamar `parser.parse(tokens)`, não estamos testando apenas o laço de despacho (`switch (token.type)`), o encadeamento de extensões (`this.options.extensions?.renderers`) ou o tratamento de erro (`silent` vs. `throw`) de `_Parser`, mas também a geração de tags HTML, a sanitização de URLs (`cleanUrl`) e o escape de entidades (`escapeHtmlEntities`) dentro de `_Renderer`. Um defeito em `src/Renderer.ts` ou `src/helpers.ts` faz falhar testes de `Parser.test.js` mesmo com o algoritmo do `Parser` correto.
- **Necessidade de *monkey-patching* pós-construção:** como `_TextRenderer` é criado com `new` na linha 20 sem parâmetro nem opção correspondente em `MarkedOptions`, a única forma de substituir seu comportamento em um teste (por exemplo, ao testar `parseInline(tokens, parser.textRenderer)`, caminho acionado por `Renderer.image` em `src/Renderer.ts:182`) é instanciar o `_TextRenderer` real primeiro e depois sobrescrever `parser.textRenderer` ou seus métodos após a criação do objeto. Esse tipo de *monkey-patching* acopla o teste à estrutura interna mutável da classe.
- **Risco de vazamento de estado global via `_defaults`:** a atribuição `this.options.renderer = this.options.renderer || new _Renderer()` na linha 16 altera `_defaults.renderer` quando o construtor é chamado sem argumentos, o que pode causar efeitos colaterais sutis entre testes que compartilham o mesmo processo caso `renderer.parser` seja reutilizado.

### 2.2 Relação com os Princípios SOLID

| Princípio | Diagnóstico no código atual (`src/Parser.ts:10–22`) | Impacto direto na testabilidade |
| :--- | :--- | :--- |
| **DIP — Inversão de Dependência** | `_Parser` (módulo de alto nível que orquestra o percurso da AST e o despacho de tokens) importa e instancia diretamente as implementações concretas `_Renderer` e `_TextRenderer` (linhas 1–2, 16 e 20), além de exigir a classe concreta `_Renderer` na assinatura de `MarkedOptions.renderer` (`src/MarkedOptions.ts:128`). | Impossibilita fornecer dublês leves (Stubs ou Spies) guiados apenas por contrato/interface no momento da construção, forçando dependência das classes reais. |
| **SRP — Responsabilidade Única** | O construtor mistura duas responsabilidades: (1) instanciar, configurar e interligar colaboradores concretos (inclusive mutando `options`/`_defaults`), e (2) manter o estado necessário para a lógica de compilação de tokens (`parse` e `parseInline`). | Aumenta o acoplamento estrutural e impede testar a lógica de roteamento de tokens sem acionar o ciclo de vida e a lógica de renderização dos colaboradores. |

---

## 3. Proposta de Refatoração (Antes vs. Depois)

A proposta abaixo introduz contratos estruturais mínimos para os renderizadores e aplica **Injeção de Dependência via construtor (com suporte também via `MarkedOptions`) e fallback padrão**, preservando integralmente a API pública do `marked`.

### 3.1 Antes (`src/Parser.ts`, linhas 1–22 — `v18.2.1`)

```ts
import { _Renderer } from './Renderer.ts';
import { _TextRenderer } from './TextRenderer.ts';
import { _defaults } from './defaults.ts';
import type { MarkedToken, Token, Tokens } from './Tokens.ts';
import type { MarkedOptions } from './MarkedOptions.ts';

export class _Parser<ParserOutput = string, RendererOutput = string> {
  options: MarkedOptions<ParserOutput, RendererOutput>;
  renderer: _Renderer<ParserOutput, RendererOutput>;
  textRenderer: _TextRenderer<RendererOutput>;
  constructor(options?: MarkedOptions<ParserOutput, RendererOutput>) {
    this.options = options || _defaults;
    this.options.renderer = this.options.renderer || new _Renderer<ParserOutput, RendererOutput>();
    this.renderer = this.options.renderer;
    this.renderer.options = this.options;
    this.renderer.parser = this;
    this.textRenderer = new _TextRenderer<RendererOutput>();
    this.textRenderer.parser = this;
  }
```

### 3.2 Depois (Proposta de Refatoração em TypeScript)

```ts
import { _Renderer } from './Renderer.ts';
import { _TextRenderer } from './TextRenderer.ts';
import { _defaults } from './defaults.ts';
import type { MarkedToken, Token, Tokens } from './Tokens.ts';
import type { MarkedOptions } from './MarkedOptions.ts';

export type ParserRenderer<ParserOutput = string, RendererOutput = string> =
  Pick<_Renderer<ParserOutput, RendererOutput>,
    | 'options' | 'parser' | 'space' | 'hr' | 'heading' | 'code' | 'table'
    | 'blockquote' | 'list' | 'checkbox' | 'html' | 'def' | 'paragraph'
    | 'text' | 'link' | 'image' | 'strong' | 'em' | 'codespan' | 'br' | 'del'
  >;

export type ParserTextRenderer<RendererOutput = string> =
  Pick<_TextRenderer<RendererOutput>,
    | 'parser' | 'strong' | 'em' | 'codespan' | 'del'
    | 'html' | 'text' | 'link' | 'image' | 'br' | 'checkbox'
  >;

export class _Parser<ParserOutput = string, RendererOutput = string> {
  options: MarkedOptions<ParserOutput, RendererOutput>;
  renderer: ParserRenderer<ParserOutput, RendererOutput>;
  textRenderer: ParserTextRenderer<RendererOutput>;

  constructor(
    options?: MarkedOptions<ParserOutput, RendererOutput>,
    renderer: ParserRenderer<ParserOutput, RendererOutput> =
      options?.renderer ?? new _Renderer<ParserOutput, RendererOutput>(),
    textRenderer: ParserTextRenderer<RendererOutput> =
      options?.textRenderer ?? new _TextRenderer<RendererOutput>(),
  ) {
    this.options = options ? { ...options } : { ..._defaults };
    this.renderer = renderer;
    this.renderer.options = this.options;
    this.renderer.parser = this;
    this.textRenderer = textRenderer;
    this.textRenderer.parser = this;
  }
```

Complementarmente, em `src/MarkedOptions.ts`, bastaria aceitar `textRenderer?: ParserTextRenderer<RendererOutput> | null` na interface `MarkedOptions` (de forma opcional) e relaxar o tipo de `renderer` para `ParserRenderer<ParserOutput, RendererOutput> | null`. Na assinatura de `parseInline` (`src/Parser.ts:130`), o segundo parâmetro também passaria a aceitar `ParserRenderer<ParserOutput, RendererOutput> | ParserTextRenderer<RendererOutput>`.

### 3.3 Como a Refatoração Desacopla sem Quebrar a API Pública
- **Retrocompatibilidade total:** todas as chamadas existentes no projeto e em código de terceiros — `new Parser()`, `new Parser(options)`, `Parser.parse(tokens, options)` e `Parser.parseInline(tokens, options)` — continuam funcionando de maneira idêntica graças aos parâmetros opcionais com valor padrão (`?? new _Renderer()` e `?? new _TextRenderer()`).
- **Fim da mutação de `_defaults`:** ao fazer cópia rasa (`options ? { ...options } : { ..._defaults }`) e não gravar `this.options.renderer = ...`, a construção de um `Parser` deixa de alterar o singleton global `_defaults`. (No restante de `src/Parser.ts`, linhas 43–205, o código já consome `this.renderer` diretamente e nunca relê `this.options.renderer`.)
- **Desacoplamento real para testes e extensões:** tanto `renderer` quanto `textRenderer` passam a depender de contratos estruturais (`ParserRenderer` e `ParserTextRenderer`) e podem ser injetados diretamente pelo construtor ou por `options`, sem herdar das classes concretas e sem *monkey-patching*.
- **Impacto desprezível em desempenho:** no *hot path* de compilação (`parse` e `parseInline`), nenhuma camada extra de abstração em tempo de execução é adicionada; os tipos existem apenas em tempo de compilação TypeScript, respeitando a prioridade de velocidade do `marked`.

*(Observação: a mesma técnica é diretamente aplicável a `src/Lexer.ts`, aceitando `tokenizer = options?.tokenizer ?? new _Tokenizer()` no construtor sem mutar `_defaults.tokenizer`.)*

---

## 4. Esboço de Teste Unitário Isolado (Viabilizado pela Refatoração)

Com a injeção de `renderer` e `textRenderer` no construtor, torna-se possível escrever testes unitários genuinamente isolados usando apenas a stack nativa do repositório (`node:test` e `node:assert/strict`), validando exclusivamente o comportamento do `Parser` sem executar nenhuma linha de `Renderer.ts` ou `TextRenderer.ts`:

```javascript
import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { Parser } from '../../lib/marked.esm.js';

describe('Parser (isolado com injeção de dependência)', () => {
  it('despacha tokens de bloco para o renderer injetado na ordem correta', () => {
    const rendererStub = {
      heading: mock.fn((token) => `[H${token.depth}:${token.text}]`),
      paragraph: mock.fn((token) => `[P:${token.text}]`),
    };

    const parser = new Parser({}, rendererStub);
    const tokens = [
      { type: 'heading', depth: 2, text: 'Título', tokens: [] },
      { type: 'paragraph', text: 'Corpo', tokens: [] },
    ];

    const result = parser.parse(tokens);

    assert.equal(result, '[H2:Título][P:Corpo]');
    assert.equal(rendererStub.heading.mock.callCount(), 1);
    assert.equal(rendererStub.paragraph.mock.callCount(), 1);
    assert.deepEqual(rendererStub.heading.mock.calls[0].arguments[0], tokens[0]);
    assert.equal(rendererStub.parser, parser);
  });

  it('usa o textRenderer injetado no construtor ao renderizar inline sem monkey-patching', () => {
    const rendererStub = {};
    const textRendererStub = {
      strong: mock.fn((token) => token.text.toUpperCase()),
      text: mock.fn((token) => token.text),
    };

    const parser = new Parser({}, rendererStub, textRendererStub);
    const inlineTokens = [
      { type: 'strong', text: 'aviso' },
      { type: 'text', text: ' importante' },
    ];

    const result = parser.parseInline(inlineTokens, parser.textRenderer);

    assert.equal(result, 'AVISO importante');
    assert.equal(textRendererStub.strong.mock.callCount(), 1);
    assert.equal(textRendererStub.text.mock.callCount(), 1);
    assert.equal(textRendererStub.parser, parser);
  });

  it('lança erro em token desconhecido sem acionar o renderer quando silent é false', () => {
    const rendererStub = {
      paragraph: mock.fn(() => 'não deve ser chamado'),
    };
    const parser = new Parser({ silent: false }, rendererStub);

    assert.throws(
      () => parser.parse([{ type: 'inexistente', raw: '' }]),
      /Token with "inexistente" type was not found\./,
    );
    assert.equal(rendererStub.paragraph.mock.callCount(), 0);
  });
});
```

Nesse cenário, cada teste verifica exclusivamente as regras do `Parser` (ordem de despacho, concatenação da saída, vínculo da referência `parser`, roteamento para `textRenderer` e erro em token desconhecido). Qualquer falha aponta com precisão para `src/Parser.ts`, eliminando falsos negativos causados por mudanças no HTML gerado por `src/Renderer.ts`.

---

## 5. Resumo Executivo para Defesa Oral

- **Trecho analisado:** o construtor de `_Parser` em `src/Parser.ts` (linhas 10–22) instancia diretamente as classes concretas `new _Renderer()` (linha 16) e `new _TextRenderer()` (linha 20), além de mutar `this.options.renderer` (atingindo `_defaults` quando `options` é omitido). O mesmo padrão se repete na classe irmã `_Lexer` (`src/Lexer.ts:32–70`) com `new _Tokenizer()`.
- **Diagnóstico de testabilidade:** sem injeção limpa, os testes de `Parser.test.js` viram testes de integração implícitos entre `Parser`, `Renderer` e `TextRenderer`; no caso de `textRenderer`, sequer há suporte em `MarkedOptions`, obrigando o uso de *monkey-patching* após a construção.
- **Princípios violados:** fere a **Inversão de Dependência (DIP)**, por acoplar o orquestrador da AST a classes concretas em vez de contratos, e a **Responsabilidade Única (SRP)**, por misturar construção/configuração de colaboradores com a lógica de compilação de tokens.
- **Refatoração proposta:** tipar `renderer` e `textRenderer` por interfaces estruturais (`ParserRenderer` e `ParserTextRenderer`) e recebê-los via construtor (ou `options`) com fallback padrão (`?? new _Renderer()` e `?? new _TextRenderer()`), sem mutar `_defaults` e mantendo 100% de retrocompatibilidade com a API pública.
- **Ganho direto nos testes:** permite injetar *Stubs* e *Spies* nativos (`node:test` `mock.fn()`) diretamente no construtor de `Parser`, garantindo testes unitários rápidos, sem efeitos colaterais globais e com falhas isoladas à lógica de despacho de tokens.
