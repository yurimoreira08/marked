// Proposta do bônus de mutação: 2 asserções que matam os 3 mutantes sobreviventes do "depois".
// Fica fora de test/ de propósito: não faz parte da suíte do projeto, só da verificação do bônus.
import { Marked } from '../../../lib/marked.esm.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';

const REPORT = '\nPlease report this to https://github.com/markedjs/marked.';

describe('Marked.onError (proposta do bônus de mutação)', () => {
  // Mata os mutantes 11 e 12: com "if (async)" trocado por "if (false)" ou com o bloco vazio, o
  // tratador devolve uma string, e o "await" do teste original esconde isso.
  it('should return a promise (async, silent)', () => {
    const result = new Marked({ async: true, silent: true }).parse(null);

    assert.ok(result instanceof Promise);
  });

  // Mata o mutante 8: escapeHtmlEntities(..., false) não reescapa uma entidade já pronta.
  it('should escape existing html entities in the silent error message', () => {
    const renderer = {
      heading() {
        throw new Error('&amp;');
      },
    };

    assert.strictEqual(
      new Marked({ silent: true, renderer }).parse('# title'),
      '<p>An error occurred:</p><pre>&amp;amp;' + REPORT + '</pre>',
    );
  });
});
