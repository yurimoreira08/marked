// Cópia CONGELADA de test/unit/onError.test.js como entrou na Etapa 7 (commit 8c365c57), antes do ajuste
// do bônus de mutação. Usada só pela rodada "depois" do Stryker (raio-x/stryker/depois.config.json), para
// que o 81,25% continue reproduzível depois que o arquivo oficial recebeu as 2 asserções. Não faz parte da suíte.
import { Marked } from '../../../lib/marked.esm.js';
import { describe, it } from 'node:test';
import assert from 'node:assert';

const REPORT = '\nPlease report this to https://github.com/markedjs/marked.';
const MESSAGE = 'marked(): input parameter is undefined or null' + REPORT;
const ERROR_HTML = '<p>An error occurred:</p><pre>' + MESSAGE + '</pre>';

describe('Marked.onError', () => {
  it('should throw the error with the report notice (sync, not silent)', () => {
    assert.throws(() => new Marked().parse(null), { message: MESSAGE });
  });

  it('should return a rejected promise (async, not silent)', async() => {
    const result = new Marked({ async: true }).parse(null);

    assert.ok(result instanceof Promise);
    await assert.rejects(result, { message: MESSAGE });
  });

  it('should return the error as html (sync, silent)', () => {
    assert.strictEqual(new Marked({ silent: true }).parse(null), ERROR_HTML);
  });

  it('should resolve with the error as html (async, silent)', async() => {
    assert.strictEqual(await new Marked({ async: true, silent: true }).parse(null), ERROR_HTML);
  });

  it('should escape html in the silent error message', () => {
    const renderer = {
      heading() {
        throw new Error('<b>"x" & y</b>');
      },
    };

    assert.strictEqual(
      new Marked({ silent: true, renderer }).parse('# title'),
      '<p>An error occurred:</p><pre>&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;' + REPORT + '</pre>',
    );
  });
});
