/**
 * Etapa 2 - Pirâmide de Testes do marked.
 *
 * O que faz: executa os testes do projeto, classifica cada um em Unidade, Integração ou
 * Sistema (critério em raio-x/etapa2-piramide.md, seção 1) e consolida as contagens.
 *
 * Uso, na raiz do repositório, depois de `npm ci` e `npm run build:esbuild`:
 *   node raio-x/scripts/etapa2-piramide.mjs
 *
 * Saídas:
 *   - terminal: JSON com todas as contagens;
 *   - raio-x/evidencias/etapa2/classificacao-unit.tsv: um teste de test/unit por linha;
 *   - raio-x/evidencias/etapa2/piramide.svg: gráfico da pirâmide.
 *
 * Nenhum número é digitado à mão: todos vêm da execução real dos testes.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { getTests } from '@markedjs/testutils';

const OUT = resolve(process.cwd(), 'raio-x/evidencias/etapa2');
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------
// 1. Executar test/unit/*.test.js e ler o resultado de cada teste
// ---------------------------------------------------------------------------
// O reporter JUnit (XML) lista cada teste individual com nome, arquivo e se foi pulado.
// Ele é gravado num arquivo temporário, lido e apagado em seguida.
const junitFile = resolve(OUT, '_unit.xml');
const unitFiles = readdirSync('test/unit')
  .filter(f => f.endsWith('.test.js'))
  .map(f => `test/unit/${f}`);
spawnSync(
  process.execPath,
  ['--test', '--test-reporter=junit', `--test-reporter-destination=${junitFile}`, ...unitFiles],
  { stdio: 'ignore' },
);
const xmlLines = readFileSync(junitFile, 'utf8').split('\n');
rmSync(junitFile);

// O XML é lido linha a linha. Um <testsuite> é um `describe` e um <testcase> é um `it`.
// `suites` acompanha o caminho de describes aninhados, para o TSV mostrar onde cada teste está.
const tests = [];
const suites = [];
for (let i = 0; i < xmlLines.length; i++) {
  const line = xmlLines[i];
  let m;
  if ((m = line.match(/<testsuite name="([^"]*)"/))) {
    suites.push(m[1]);
  } else if (line.includes('</testsuite>')) {
    suites.pop();
  } else if ((m = line.match(/<testcase name="([^"]*)".*file="([^"]*)"/))) {
    // Quando o teste é pulado, a linha seguinte do XML é <skipped .../>.
    const skipped = (xmlLines[i + 1] ?? '').includes('<skipped');
    tests.push({
      file: basename(m[2].replaceAll('\\', '/')),
      suitePath: suites.join(' > '),
      name: unescapeXml(unescapeXml(m[1])), // o Node escapa duas vezes (&amp;quot;), então desfazemos duas vezes
      skipped,
    });
  }
}

function unescapeXml(s) {
  return s
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
}

// ---------------------------------------------------------------------------
// 2. Classificar cada teste de unit
// ---------------------------------------------------------------------------
// O XML dá o nome do teste, mas não o que ele faz. Para decidir o nível, olhamos o código
// do teste (o corpo do `it(...)`) e procuramos chamadas características.

/** Divide o arquivo de teste em blocos, um por `it('nome', ...)`: { name, body }. */
function sourceBlocks(file) {
  const src = readFileSync(resolve('test/unit', file), 'utf8');
  // Captura o nome literal do teste (aspas simples, duplas ou crase) logo após `it(`.
  const itRegex = /^\s*it\(\s*(['"`])((?:\\.|(?!\1).)*)\1/gm;
  const starts = [...src.matchAll(itRegex)].map(m => ({
    name: m[2].replace(/\\(['"`])/g, '$1'),
    index: m.index,
  }));
  // O corpo de um teste vai do seu `it(` até o `it(` seguinte (ou o fim do arquivo).
  return starts.map((s, k) => ({
    name: s.name,
    body: src.slice(s.index, starts[k + 1]?.index ?? src.length),
  }));
}

/**
 * Liga cada teste executado ao seu bloco no código-fonte, preenchendo `test.body`.
 * A ligação segue a ordem do arquivo, o que resolve nomes repetidos em describes
 * diferentes (ex.: "uses GFM by default" existe em dois lugares de bin.test.js).
 * Testes cujo nome é montado em tempo de execução (laços com template string) não
 * têm bloco com esse nome: ficam com `body` indefinido e recebem o padrão do arquivo.
 */
function attachBodies(fileTests, blocks) {
  let next = 0;
  for (const t of fileTests) {
    const j = blocks.findIndex((b, k) => k >= next && b.name === t.name);
    if (j >= 0) {
      t.body = blocks[j].body;
      next = j + 1;
    }
  }
}

// Sistema: o teste sobe o CLI como processo real. `await tokens(` é um helper local de
// bin.test.js que chama `execMarkedString`, por isso também conta.
const SYSTEM_RE = /execFileAsync\(|execMarked\(|execMarkedString\(|execAsync\(|await tokens\(/;

// Integração: o teste atravessa o pipeline Lexer -> Parser -> Renderer pela API pública
// (parse, parseInline, marked.use, new Marked, walkTokens). Testes que só chamam
// `lexer()`, `setOptions` ou `defaults` não casam e ficam como Unidade.
const PIPELINE_RE = /\.parse\(|\bmarked\(|\bparseInline\(|\.parseInline\(|\.use\(|new Marked|\.walkTokens\(|\bwalkTokens\(/;

/** Devolve [nível, motivo] de um teste. O motivo vai para a coluna `motivo` do TSV. */
function classify(test) {
  switch (test.file) {
    // Lexer e Parser são sempre testados isoladamente: Lexer recebe markdown e devolve
    // tokens; Parser recebe tokens montados à mão e devolve HTML.
    case 'Lexer.test.js':
      return ['Unidade', 'Chama só Lexer (src -> tokens)'];
    case 'Parser.test.js':
      return ['Unidade', 'Chama só Parser (tokens montados à mão -> HTML)'];

    // O CLI é testado de dois jeitos: processo real (Sistema) ou main() em processo,
    // com process/stdin/stdout simulados (Integração).
    case 'bin.test.js':
      if (test.body && SYSTEM_RE.test(test.body)) {
        return ['Sistema', 'Executa o CLI como processo real (execFile/exec)'];
      }
      return ['Integração', 'main() em processo, com process/stdin/stdout simulados (mock)'];

    // Hooks, instance e marked: depende do que o corpo do teste faz.
    default:
      if (test.body === undefined) {
        return ['Integração', 'Corpo não localizado: padrão do arquivo'];
      }
      if (PIPELINE_RE.test(test.body)) {
        return ['Integração', 'Atravessa Lexer+Parser+Renderer pela API pública'];
      }
      return ['Unidade', 'Não passa pelo pipeline; testa uma função/valor isolado'];
  }
}

for (const file of new Set(tests.map(t => t.file))) {
  attachBodies(tests.filter(t => t.file === file), sourceBlocks(file));
}
const testsWithoutBody = tests.filter(t => t.body === undefined).length;
tests.forEach(t => { [t.level, t.reason] = classify(t); });

// TSV com a classificação de cada teste, para consulta e conferência na defesa.
const tsvRows = tests.map(t =>
  [t.file, t.suitePath, t.name, t.skipped ? 'skip' : '', t.level, t.reason].join('\t'));
writeFileSync(
  resolve(OUT, 'classificacao-unit.tsv'),
  ['arquivo\tsuite\tteste\tskip\tnivel\tmotivo', ...tsvRows].join('\n') + '\n',
);

// ---------------------------------------------------------------------------
// 3. Contar os casos de test/specs
// ---------------------------------------------------------------------------
// Usa a mesma função (getTests) que test/run-spec-tests.js. Cada pasta tem "seções"
// (um arquivo .md ou uma seção de um .json da especificação) e cada seção tem vários casos.
// Contamos os casos, que são as verificações individuais. Todos são Integração, pois
// convertem Markdown em HTML pelo pipeline completo.
const specDirs = ['commonmark', 'gfm', 'new', 'original', 'redos'];
const specGroups = await getTests(specDirs.map(d => resolve('test/specs', d)));
const specs = specDirs.map((dir, i) => ({
  dir,
  sections: Object.keys(specGroups[i]).length,
  cases: Object.values(specGroups[i]).reduce((sum, section) => sum + section.specs.length, 0),
}));

// ---------------------------------------------------------------------------
// 4. Executar os testes de pacote (cjs e umd)
// ---------------------------------------------------------------------------
// Cada arquivo faz uma única checagem sobre o pacote gerado e falha (código de saída
// diferente de 0) se ela não passar. Contam 1 teste de Sistema cada.
const packageTests = ['test/cjs-test.cjs', 'test/umd-test.js'].map(file => {
  const result = spawnSync(process.execPath, [file], { stdio: 'ignore' });
  return { file, tests: 1, passed: result.status === 0 };
});

// ---------------------------------------------------------------------------
// 5. Consolidar
// ---------------------------------------------------------------------------
// Contagem por arquivo de test/unit.
const byFile = {};
for (const t of tests) {
  byFile[t.file] ??= { Unidade: 0, Integração: 0, Sistema: 0, skip: 0, total: 0 };
  byFile[t.file][t.level]++;
  byFile[t.file].total++;
  if (t.skipped) byFile[t.file].skip++;
}

// Totais da pirâmide = testes de unit + casos de spec (Integração) + testes de pacote (Sistema).
const countUnitLevel = level => tests.filter(t => t.level === level).length;
const specCaseTotal = specs.reduce((sum, s) => sum + s.cases, 0);
const totals = {
  Unidade: countUnitLevel('Unidade'),
  Integração: countUnitLevel('Integração') + specCaseTotal,
  Sistema: countUnitLevel('Sistema') + packageTests.length,
};
totals.total = totals.Unidade + totals.Integração + totals.Sistema;

const result = {
  unitTests: tests.length,
  unitTestsWithoutBody: testsWithoutBody,
  byFile,
  specs,
  specCaseTotal,
  packageTests,
  totals,
};

// ---------------------------------------------------------------------------
// 6. Gráfico SVG da pirâmide
// ---------------------------------------------------------------------------
// O gráfico tem duas partes:
//  - Pirâmide (esquema): 3 camadas de altura igual, Sistema no topo e Unidade na base. O
//    tamanho da camada NÃO representa a quantidade; o que importa é o número dentro dela e
//    a descrição de onde vêm os testes, à direita.
//  - Barra empilhada (escala real): mostra a proporção linear entre os três níveis, que a
//    pirâmide não consegue mostrar (Sistema e Unidade ficam bem finas).
const percentOf = value => (100 * value / totals.total).toFixed(1).replace('.', ',');

// De onde vêm os testes de cada nível (texto exibido ao lado da pirâmide).
const unitIntegration = Object.values(byFile).reduce((sum, f) => sum + f.Integração, 0);
const sources = {
  Sistema: [
    `${byFile['bin.test.js']?.Sistema ?? 0} do CLI como processo real (bin.test.js)`,
    `${packageTests.length} dos pacotes gerados (cjs e umd)`,
  ],
  Integração: [
    `${specCaseTotal} casos de test/specs (CommonMark, GFM, new, original, redos)`,
    `${unitIntegration} testes de test/unit (Hooks, instance, marked, bin)`,
  ],
  Unidade: Object.entries(byFile)
    .filter(([, f]) => f.Unidade > 0)
    .map(([file, f]) => `${f.Unidade} em ${file}`),
};

// Cores escuras o bastante para o texto branco ter contraste suficiente.
const levels = [['Sistema', '#b03a2e'], ['Integração', '#1f618d'], ['Unidade', '#1e8449']];
const svgWidth = 960, svgHeight = 500;
const apexX = 250, apexY = 84, layerHeight = 100, baseHalfWidth = 210;
const halfWidthAt = y => baseHalfWidth * (y - apexY) / (layerHeight * levels.length);
const textX = 500;

const layers = levels.map(([level, color], i) => {
  const top = apexY + i * layerHeight;
  const bottom = top + layerHeight;
  const midY = top + layerHeight / 2;
  const polygon = [
    [apexX - halfWidthAt(top), top], [apexX + halfWidthAt(top), top],
    [apexX + halfWidthAt(bottom), bottom], [apexX - halfWidthAt(bottom), bottom],
  ].map(([x, y]) => `${x},${y}`).join(' ');
  const details = sources[level]
    .map((line, k) => `<text x="${textX}" y="${midY + 8 + k * 18}" font-size="13" fill="#444">${line}</text>`)
    .join('');
  return `<polygon points="${polygon}" fill="${color}" stroke="#fff" stroke-width="3"/>` +
    `<text x="${apexX}" y="${midY + 7}" font-size="22" font-weight="700" fill="#fff" text-anchor="middle">${totals[level]}</text>` +
    `<line x1="${apexX + halfWidthAt(midY) + 12}" y1="${midY}" x2="${textX - 12}" y2="${midY}" stroke="#bbb" stroke-dasharray="3 4"/>` +
    `<text x="${textX}" y="${midY - 12}" font-size="17" font-weight="700" fill="${color}">${level} · ${percentOf(totals[level])}%</text>` +
    details;
}).join('');

// Barra empilhada em escala linear, da esquerda para a direita: Integração, Unidade, Sistema.
const barX = 40, barY = 432, barWidth = 880, barHeight = 26;
let cursor = barX;
const barSegments = ['Integração', 'Unidade', 'Sistema'].map(level => {
  const color = levels.find(([l]) => l === level)[1];
  const width = barWidth * totals[level] / totals.total;
  const rect = `<rect x="${cursor}" y="${barY}" width="${width}" height="${barHeight}" fill="${color}"/>`;
  cursor += width;
  return rect;
}).join('');
const legend = ['Integração', 'Unidade', 'Sistema'].map((level, k) => {
  const color = levels.find(([l]) => l === level)[1];
  return `<tspan fill="${color}" font-weight="700">■</tspan> ${level} ${percentOf(totals[level])}%` +
    (k < 2 ? '<tspan dx="22"> </tspan>' : '');
}).join('');

writeFileSync(
  resolve(OUT, 'piramide.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${svgHeight}" font-family="Segoe UI, Arial, sans-serif">` +
  `<rect width="${svgWidth}" height="${svgHeight}" fill="#fff"/>` +
  `<text x="${barX}" y="34" font-size="22" font-weight="700" fill="#222">Pirâmide de testes do marked · ${totals.total} testes</text>` +
  `<text x="${barX}" y="56" font-size="13" fill="#666">As camadas têm altura igual (esquema); a barra abaixo mostra a proporção real.</text>` +
  layers +
  `<text x="${barX}" y="${barY - 10}" font-size="13" font-weight="700" fill="#222">Proporção real (escala linear)</text>` +
  barSegments +
  `<text x="${barX}" y="${barY + barHeight + 24}" font-size="13" fill="#444">${legend}</text>` +
  `</svg>\n`,
);

console.log(JSON.stringify(result, null, 2));
