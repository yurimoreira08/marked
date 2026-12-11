# Engenharia de Software III: análise do marked

Trabalho da disciplina de **Engenharia de Software III** (IFPI) sobre o *marked* v18.2.1, um compilador de Markdown para HTML.

> Este arquivo é a própria demonstração: o marked lê este `.md` e devolve o `.html`.

## O sistema sob análise

O **marked** transforma texto Markdown em HTML. O processamento tem etapas bem definidas:

1. **Pré-processamento** do texto de entrada (`Hooks.preprocess`)
2. **Análise léxica em blocos** (`Lexer.lex`)
3. **Análise léxica inline**: ênfase, links, trechos de código
4. **Geração do HTML** (`Parser.parse` e `Renderer`)
5. **Pós-processamento** do resultado (`Hooks.postprocess`)

## Etapas do trabalho

| Etapa | Assunto                                   |
|-------|-------------------------------------------|
| 1     | Build e execução da suíte de testes       |
| 2     | Pirâmide de testes                        |
| 3     | Cobertura de testes (C0 e C1)             |
| 4     | Métricas de projeto: LCOM, CBO e CC       |
| 5     | Leitura qualitativa dos testes            |
| 6     | Testabilidade e refatoração do `Parser`   |
| 7     | Testes de `Marked.onError`                |
| Bônus | Teste de mutação do `Marked.onError`      |

## Conceitos de teste usados

- **Cobertura C0**: cobertura de comandos (linhas executadas)
- **Cobertura C1**: cobertura de ramos (desvios `if`/`else`)
- **Teste de mutação**: pequenas alterações no código (*mutantes*) mostram se os testes as detectam
  - Mutante **morto**: algum teste falhou, então os testes são bons
  - Mutante **sobrevivente**: nenhum teste falhou, então falta um teste
- **Pirâmide de testes**: muitos testes de unidade, menos de integração, poucos de ponta a ponta

Métricas de projeto:

- [x] **LCOM**: falta de coesão entre os métodos de uma classe
- [x] **CBO**: acoplamento entre classes
- [x] **CC**: complexidade ciclomática
- [ ] Todas as métricas na faixa ideal (o `Parser` ainda tem pontos a melhorar)

## Exemplo de teste de unidade

Os testes do projeto usam o executor nativo do Node.js (`node:test`):

```javascript
import { marked } from './lib/marked.esm.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';

describe('parseInline', () => {
  it('converte markdown inline sem tags de parágrafo', () => {
    assert.strictEqual(
      marked.parseInline('**Olá** _mundo_'),
      '<strong>Olá</strong> <em>mundo</em>'
    );
  });
});
```

## Como o marked é testado

Os testes de especificação ficam em `test/specs/` e funcionam em pares:

- um arquivo `.md` com a **entrada**
- um arquivo `.html` com a **saída esperada**

O teste passa quando o HTML gerado é igual ao esperado. É o mesmo fluxo que esta demonstração mostra.

## Recado para o professor Anthony

Professor Anthony, este arquivo foi convertido sem nenhum erro. Se o marked aguentou tudo isso, a nossa nota também aguenta. 😄

- [x] Trabalho entregue
- [x] Mutantes derrotados (quase todos)
- [ ] Nota 10 (a combinar)

---

Mais informações no [repositório do marked](https://github.com/markedjs/marked).
