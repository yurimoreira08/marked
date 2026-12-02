/**
 * Etapa 3 - Cobertura de Testes (C0 e C1) do marked.
 *
 * O que faz:
 *   1. Gera um bundle de MEDIÇÃO em lib/marked.esm.js (igual ao oficial, mas sem minificar e com
 *      sourcemap), porque os testes importam lib/ e não src/.
 *   2. Roda test/run-spec-tests.js + test/unit/*.test.js numa única execução do `node --test`,
 *      coletando a cobertura bruta do V8 (NODE_V8_COVERAGE) de todos os processos.
 *   3. Lê cada arquivo de src/ com o compilador do TypeScript, encontra os COMANDOS (C0) e os
 *      RESULTADOS de cada DECISÃO (C1) e consulta, no V8, quantas vezes cada um executou.
 *   4. Restaura o build oficial (`node esbuild.config.js`), mesmo se algo falhar.
 *
 * Uso, na raiz do repositório, depois de `npm ci`:
 *   node raio-x/scripts/etapa3-cobertura.mjs
 *
 * Saídas em raio-x/evidencias/etapa3/ (todas regeneradas a cada execução):
 *   cobertura-por-arquivo.tsv, cobertura-por-metodo.tsv, nao-cobertos.tsv, resumo.json,
 *   cobertura.svg, tabelas.md, execucao-testes.log e node-coverage.lcov (relatório do próprio Node,
 *   guardado só para comparação; ver raio-x/etapa3-cobertura.md, seção 4).
 *
 * Nenhum número é digitado à mão: todos saem da execução real dos testes.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, mkdtempSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import * as esbuild from 'esbuild';
import ts from 'typescript';

const ROOT = process.cwd();
const OUT = resolve(ROOT, 'raio-x/evidencias/etapa3');
const BUNDLE = resolve(ROOT, 'lib/marked.esm.js');
mkdirSync(OUT, { recursive: true });

const unitFiles = readdirSync('test/unit')
  .filter(f => f.endsWith('.test.js'))
  .sort()
  .map(f => `test/unit/${f}`);
const testFiles = ['test/run-spec-tests.js', ...unitFiles];

// Comando de teste exatamente como é executado (registrado no resumo e no relatório).
const testArgs = [
  '--test',
  '--experimental-test-coverage',
  '--test-reporter=spec', `--test-reporter-destination=${join(OUT, 'execucao-testes.log')}`,
  '--test-reporter=lcov', `--test-reporter-destination=${join(OUT, 'node-coverage.lcov')}`,
  ...testFiles,
];

const v8Dir = mkdtempSync(join(tmpdir(), 'marked-v8-'));
let bundleText, sourceMap, testRun;
const timeFailures = []; // falhas só por tempo nos testes de ReDoS (ver abaixo)
try {
  // -------------------------------------------------------------------------
  // 1. Bundle de medição
  // -------------------------------------------------------------------------
  // O build oficial é minificado. A minificação reescreve `if/else` como `?:` e `&&`, o que
  // embaralha o mapeamento dos ramos de volta para src/. Por isso a medição usa minify: false.
  // O resto da configuração (entrada, bundle, formato ESM, sourcemap) é a mesma de esbuild.config.js.
  await esbuild.build({
    entryPoints: ['src/marked.ts'],
    bundle: true,
    minify: false,
    sourcemap: true,
    format: 'esm',
    outfile: BUNDLE,
    logLevel: 'silent',
  });
  bundleText = readFileSync(BUNDLE, 'utf8');
  sourceMap = JSON.parse(readFileSync(`${BUNDLE}.map`, 'utf8'));

  // -------------------------------------------------------------------------
  // 2. Execução dos testes com coleta do V8
  // -------------------------------------------------------------------------
  // NODE_V8_COVERAGE faz CADA processo Node (o runner, um por arquivo de teste e os filhos que o
  // bin.test.js sobe) gravar a contagem de execução por bloco de código. O --enable-source-maps
  // só serve para o relatório do próprio Node (node-coverage.lcov) apontar para src/*.ts.
  testRun = spawnSync(process.execPath, testArgs, {
    env: { ...process.env, NODE_V8_COVERAGE: v8Dir, NODE_OPTIONS: '--enable-source-maps' },
    stdio: 'inherit',
  });
  if (testRun.status !== 0) {
    // Os testes de test/specs/redos têm limite de 1 s. Com a contagem por bloco do V8 ligada, o
    // código roda mais devagar e um deles pode estourar o tempo, mesmo com a saída correta. Só
    // essa falha ("took too long") é tolerada; qualquer outra invalida a medição.
    const log = readFileSync(join(OUT, 'execucao-testes.log'), 'utf8');
    const failing = log.slice(log.indexOf('✖ failing tests:'));
    // O `ℹ fail N` do Node conta o teste e também a suíte que o contém, por isso comparamos os
    // erros listados: todos precisam ser "took too long".
    const errors = failing.match(/^\s+\w*Error\b.*$/gm) ?? [];
    const timeouts = errors.filter(e => /AssertionError \[ERR_ASSERTION\]: took too long: [\d.]+s/.test(e));
    if (!(errors.length > 0 && timeouts.length === errors.length)) {
      throw new Error(`os testes falharam (código ${testRun.status}); a cobertura não é válida`);
    }
    timeFailures.push(...[...failing.matchAll(/^✖ (.+) should pass \(.*\n\s+AssertionError \[ERR_ASSERTION\]: (took too long: [\d.]+s)/gm)]
      .map(m => `${m[1]}: ${m[2]}`));
  }
} finally {
  // Restaura o build oficial (minificado), para não deixar lib/ diferente do `npm run build:esbuild`.
  spawnSync(process.execPath, ['esbuild.config.js'], { stdio: 'ignore' });
}

// ---------------------------------------------------------------------------
// 3. Contagem de execução por posição do bundle
// ---------------------------------------------------------------------------
// O V8 entrega intervalos [início, fim) com uma contagem; intervalos internos (um `if`, um ramo
// do `?:`) refinam o intervalo da função que os contém. A contagem de uma posição é a do menor
// intervalo que a contém. Para cada processo, "pintamos" os intervalos do mais externo para o mais
// interno e somamos o resultado de todos os processos.
const count = new Float64Array(bundleText.length);
let processesWithBundle = 0;
for (const file of readdirSync(v8Dir)) {
  const { result } = JSON.parse(readFileSync(join(v8Dir, file), 'utf8'));
  const script = result.find(s => s.url.replaceAll('\\', '/').endsWith('/lib/marked.esm.js'));
  if (!script) continue;
  processesWithBundle++;
  const ranges = script.functions
    .flatMap(f => f.ranges)
    .sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
  const layer = new Float64Array(bundleText.length);
  for (const r of ranges) layer.fill(r.count, r.startOffset, r.endOffset);
  for (let i = 0; i < layer.length; i++) count[i] += layer[i];
}
rmSync(v8Dir, { recursive: true, force: true });

// ---------------------------------------------------------------------------
// 4. Sourcemap invertido: posição em src/*.ts -> posição no bundle
// ---------------------------------------------------------------------------
// Decodificação do campo `mappings` (Base64 VLQ, formato Source Map v3), sem dependências.
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const lineStarts = [0];
for (let i = 0; i < bundleText.length; i++) if (bundleText[i] === '\n') lineStarts.push(i + 1);
const sourceIndexToFile = sourceMap.sources.map(s => {
  const m = s.replaceAll('\\', '/').match(/(?:^|\/)src\/([^/]+\.ts)$/);
  return m ? m[1] : null;
});
// fileIndex[arquivo] = Map(linhaOriginal -> [{ col, gen }] ordenado por col)
const fileIndex = {};
{
  let srcIdx = 0, origLine = 0, origCol = 0;
  const lines = sourceMap.mappings.split(';');
  for (let genLine = 0; genLine < lines.length; genLine++) {
    let genCol = 0;
    for (const seg of lines[genLine].split(',')) {
      if (!seg) continue;
      const fields = [];
      let value = 0, shift = 0;
      for (const ch of seg) {
        const digit = B64.indexOf(ch);
        value += (digit & 31) << shift;
        if (digit & 32) {
          shift += 5;
        } else {
          fields.push(value & 1 ? -(value >>> 1) : value >>> 1);
          value = 0;
          shift = 0;
        }
      }
      genCol += fields[0];
      if (fields.length < 4) continue;
      srcIdx += fields[1];
      origLine += fields[2];
      origCol += fields[3];
      const file = sourceIndexToFile[srcIdx];
      if (!file) continue;
      const byLine = (fileIndex[file] ??= new Map());
      if (!byLine.has(origLine)) byLine.set(origLine, []);
      byLine.get(origLine).push({ col: origCol, gen: lineStarts[genLine] + genCol });
    }
  }
  for (const byLine of Object.values(fileIndex)) {
    for (const list of byLine.values()) list.sort((a, b) => a.col - b.col || a.gen - b.gen);
  }
}

const mappingStats = { exatoConferido: 0, exatoAjustado: 0, deslocamentoConferido: 0, naoConferido: 0 };
const unverifiedPositions = [];
// Aspas simples viram duplas no bundle; para comparar texto, normalizamos as duas.
const normalize = s => s.replaceAll('\'', '"');
/**
 * Contagem de execução de uma posição de src/, ou null se ela não puder ser localizada no bundle
 * com segurança (esses casos ficam fora da conta e são listados no resumo).
 *
 * TODA posição é conferida pelo texto: o trecho do bundle precisa começar com o mesmo token do
 * original. Isso importa porque o V8 conta por intervalo de caracteres, e errar por 1 caractere
 * troca a contagem. Dois casos reais do esbuild que esta conferência resolve:
 *   - o `return` de `if (x) return;` tem mapeamento, mas apontando para o espaço ANTES do `return`
 *     (fora do intervalo do V8 para o ramo verdadeiro). Pulamos os espaços do bundle e conferimos;
 *   - alguns tokens não têm mapeamento nenhum. Partimos do mapeamento anterior da mesma linha,
 *     somamos a diferença de colunas e conferimos o texto.
 */
function countAt(file, sf, pos) {
  // O esbuild pode remover ou mover parênteses; o 1º token de verdade é o que tem mapeamento.
  while (sf.text[pos] === '(' || sf.text[pos] === ' ') pos++;
  const { line, character } = sf.getLineAndCharacterOfPosition(pos);
  const list = fileIndex[file]?.get(line) ?? [];
  const original = normalize(sf.text.slice(pos, pos + 8).split(/\r?\n/)[0]);
  // 1º token do original (identificador/palavra-chave, ou 1 caractere). O esbuild pode renomear
  // identificadores com sufixo (`lexer` -> `lexer2`), então basta o bundle COMEÇAR com o token.
  const token = original.match(/^[A-Za-z_$][\w$]*|^\S/)?.[0] ?? '';
  const startsWithToken = gen => token && normalize(bundleText.slice(gen, gen + token.length)) === token;
  // Comparação estrita (8 caracteres), usada no caminho mais arriscado (diferença de colunas).
  const matchesStrict = gen => original && normalize(bundleText.slice(gen, gen + original.length)) === original;

  const exact = list.find(m => m.col === character);
  if (exact) {
    if (startsWithToken(exact.gen)) {
      mappingStats.exatoConferido++;
      return count[exact.gen];
    }
    let gen = exact.gen;
    while (/\s/.test(bundleText[gen])) gen++;
    if (startsWithToken(gen)) {
      mappingStats.exatoAjustado++;
      return count[gen];
    }
  }
  const prev = list.filter(m => m.col < character).at(-1);
  if (prev) {
    const candidate = prev.gen + (character - prev.col);
    if (matchesStrict(candidate)) {
      mappingStats.deslocamentoConferido++;
      return count[candidate];
    }
  }
  mappingStats.naoConferido++;
  unverifiedPositions.push(`src/${file}:${line + 1}:${character + 1} ${JSON.stringify(original)}`);
  return null;
}
/** a - b, propagando null: um resultado calculado a partir de posição não localizada fica fora da conta. */
const sub = (a, b) => (a === null || b === null ? null : a - b);

// ---------------------------------------------------------------------------
// 5. Comandos (C0) e resultados de decisões (C1) em cada arquivo de src/
// ---------------------------------------------------------------------------
// C0 = comandos executados / comandos executáveis.
// C1 = resultados de decisão executados / resultados possíveis (cada decisão tem 2 resultados,
//      exceto switch, que tem um por grupo de case). Critérios detalhados no relatório, seção 1.
const STATEMENT_KINDS = new Set([
  ts.SyntaxKind.ExpressionStatement, ts.SyntaxKind.VariableStatement, ts.SyntaxKind.ReturnStatement,
  ts.SyntaxKind.IfStatement, ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForOfStatement,
  ts.SyntaxKind.ForInStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement,
  ts.SyntaxKind.SwitchStatement, ts.SyntaxKind.ThrowStatement, ts.SyntaxKind.TryStatement,
  ts.SyntaxKind.BreakStatement, ts.SyntaxKind.ContinueStatement,
]);
const LOGICAL_OPERATORS = new Map([
  [ts.SyntaxKind.AmpersandAmpersandToken, '&&'], [ts.SyntaxKind.BarBarToken, '||'],
  [ts.SyntaxKind.QuestionQuestionToken, '??'], [ts.SyntaxKind.AmpersandAmpersandEqualsToken, '&&='],
  [ts.SyntaxKind.BarBarEqualsToken, '||='], [ts.SyntaxKind.QuestionQuestionEqualsToken, '??='],
]);
const MODULE_LEVEL = '(nível do módulo)';

const hasModifier = (node, kind) => !!node.modifiers?.some(m => m.kind === kind);
/** Nós que só existem para o compilador e somem no JavaScript gerado. */
const isTypeOnly = node => ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node)
  || ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)
  || hasModifier(node, ts.SyntaxKind.DeclareKeyword)
  || ((ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node)) && !node.body);
/** Primeira posição executável de um comando: o 1º comando de um bloco, ou o próprio comando. */
/**
 * Posição usada para consultar a contagem de um comando. `export const x = ...` vira `var x = ...`
 * no bundle e modificadores de TS (`private`, `static`) mudam de forma, então usamos o nome.
 */
const stmtPos = (sf, node) => (ts.isVariableStatement(node)
  ? node.declarationList.declarations[0].getStart(sf)
  : ts.isPropertyDeclaration(node) ? node.name.getStart(sf) : node.getStart(sf));
/** 1º comando que existe em tempo de execução (ignora `type X = ...` local). */
const firstRuntime = statements => statements.find(s => !isTypeOnly(s));
const firstPos = (sf, stmt) => stmtPos(sf, (ts.isBlock(stmt) && firstRuntime(stmt.statements)) || stmt);
const propName = name => (name && (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isPrivateIdentifier(name)) ? name.text : '?');

/** Nome do método/função que "dona" do código, ou null quando é uma função anônima (callback). */
function ownerName(node) {
  const cls = node.parent && ts.isClassLike(node.parent) ? (node.parent.name?.text ?? '(classe)') : null;
  if (ts.isConstructorDeclaration(node)) return `${cls}.constructor`;
  if (ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) {
    const prefix = ts.isGetAccessor(node) ? 'get ' : ts.isSetAccessor(node) ? 'set ' : '';
    return cls ? `${cls}.${prefix}${propName(node.name)}` : `${prefix}${propName(node.name)}`;
  }
  if (ts.isFunctionDeclaration(node)) return node.name?.text ?? '(função)';
  if (ts.isArrowFunction(node) || ts.isFunctionExpression(node)) {
    const p = node.parent;
    if (ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return p.name.text;
    if (ts.isPropertyAssignment(p)) return propName(p.name);
    if (ts.isPropertyDeclaration(p)) {
      const c = ts.isClassLike(p.parent) ? p.parent.name?.text : null;
      return c ? `${c}.${propName(p.name)}` : propName(p.name);
    }
  }
  return null;
}

const srcFiles = readdirSync('src').filter(f => f.endsWith('.ts')).sort();
const typeOnlyFiles = srcFiles.filter(f => !fileIndex[f]);
const statements = [];
const outcomes = [];
const methods = new Map(); // `${arquivo}|${nome}` -> { arquivo, nome, linha, chamadas }

for (const file of srcFiles) {
  if (!fileIndex[file]) continue; // arquivo só de tipos: nada dele existe no JavaScript gerado
  const text = readFileSync(join('src', file), 'utf8');
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const lineOf = pos => sf.getLineAndCharacterOfPosition(pos).line + 1;
  const snippet = node => node.getText(sf).replace(/\s+/g, ' ').slice(0, 70);
  const at = pos => countAt(file, sf, pos);

  const addOutcomes = (node, owner, kind, list) => {
    const decisionId = outcomes.length;
    for (const o of list) {
      outcomes.push({ file, owner, line: lineOf(node.getStart(sf)), kind, decisionId, label: o.label, count: o.count, code: snippet(node) });
    }
  };

  const visit = (node, owner) => {
    if (isTypeOnly(node)) return;

    const name = ownerName(node);
    if (name) {
      owner = name;
      const body = node.body;
      // Chamadas = execuções do 1º comando do corpo (ou da expressão, em `x => expr`).
      const calls = body ? at(firstPos(sf, body)) : null;
      const key = `${file}|${name}`;
      if (!methods.has(key)) methods.set(key, { file, name, line: lineOf(node.getStart(sf)), calls });
    }

    if (STATEMENT_KINDS.has(node.kind) || (ts.isPropertyDeclaration(node) && node.initializer)) {
      statements.push({ file, owner, line: lineOf(node.getStart(sf)), count: at(stmtPos(sf, node)), code: snippet(node) });
    }

    if (ts.isIfStatement(node)) {
      const here = at(node.getStart(sf));
      const thenCount = at(firstPos(sf, node.thenStatement));
      addOutcomes(node, owner, 'if', [
        { label: 'verdadeiro', count: thenCount },
        { label: 'falso', count: node.elseStatement ? at(firstPos(sf, node.elseStatement)) : sub(here, thenCount) },
      ]);
    } else if (ts.isConditionalExpression(node)) {
      addOutcomes(node, owner, '?:', [
        { label: 'verdadeiro', count: at(node.whenTrue.getStart(sf)) },
        { label: 'falso', count: at(node.whenFalse.getStart(sf)) },
      ]);
    } else if (ts.isBinaryExpression(node) && LOGICAL_OPERATORS.has(node.operatorToken.kind)) {
      // `a && b`: o lado direito só roda em parte das vezes; o restante é o curto-circuito.
      const total = at(node.getStart(sf));
      const right = at(node.right.getStart(sf));
      addOutcomes(node, owner, LOGICAL_OPERATORS.get(node.operatorToken.kind), [
        { label: 'avalia o lado direito', count: right },
        { label: 'curto-circuito', count: sub(total, right) },
      ]);
    } else if (ts.isForStatement(node) || ts.isForOfStatement(node) || ts.isForInStatement(node) || ts.isWhileStatement(node)) {
      // Aproximação documentada: "sai do laço" conta como coberto sempre que o laço é alcançado.
      const kind = ts.isWhileStatement(node) ? 'while' : ts.isForOfStatement(node) ? 'for-of' : ts.isForInStatement(node) ? 'for-in' : 'for';
      addOutcomes(node, owner, kind, [
        { label: 'entra no corpo', count: at(firstPos(sf, node.statement)) },
        { label: 'sai do laço', count: at(node.getStart(sf)) },
      ]);
    } else if (ts.isDoStatement(node)) {
      // O corpo do do-while sempre roda 1 vez; a condição verdadeira é a repetição.
      const here = at(node.getStart(sf));
      addOutcomes(node, owner, 'do-while', [
        { label: 'repete', count: sub(at(firstPos(sf, node.statement)), here) },
        { label: 'sai do laço', count: here },
      ]);
    } else if (ts.isSwitchStatement(node)) {
      // `case 'a': case 'b': ...código` é UM resultado (os labels vazios caem no mesmo código).
      const list = [];
      let labels = [];
      let groupSum = 0;
      for (const clause of node.caseBlock.clauses) {
        labels.push(ts.isDefaultClause(clause) ? 'default' : `case ${clause.expression.getText(sf)}`);
        if (!clause.statements.length) continue;
        const c = at(clause.statements[0].getStart(sf));
        groupSum = groupSum === null || c === null ? null : groupSum + c;
        list.push({ label: labels.join(' / ').slice(0, 60), count: c });
        labels = [];
      }
      if (!node.caseBlock.clauses.some(ts.isDefaultClause)) {
        list.push({ label: 'nenhum case (default implícito)', count: sub(at(node.getStart(sf)), groupSum) });
      }
      addOutcomes(node, owner, 'switch', list);
    } else if (ts.isTryStatement(node) && node.catchClause) {
      addOutcomes(node, owner, 'try/catch', [
        { label: 'executa o try', count: at(firstPos(sf, node.tryBlock)) },
        { label: 'entra no catch', count: at(firstPos(sf, node.catchClause.block)) },
      ]);
    }

    ts.forEachChild(node, child => visit(child, owner));
  };
  visit(sf, MODULE_LEVEL);
}

// Itens sem posição no bundle não entram na conta (são listados no resumo).
const covered = item => item.count !== null && item.count > 0;
const measurable = item => item.count !== null;
const unmappedStatements = statements.filter(s => !measurable(s));
const unmappedOutcomes = outcomes.filter(o => !measurable(o));

const pct = (n, d) => (d ? (100 * n) / d : null);
const fmtPct = v => (v === null ? '—' : `${v.toFixed(2).replace('.', ',')}%`);
function summarize(stmts, outs) {
  const s = stmts.filter(measurable);
  const o = outs.filter(measurable);
  return {
    comandos: s.length,
    comandosCobertos: s.filter(covered).length,
    decisoes: new Set(o.map(x => x.decisionId)).size,
    resultados: o.length,
    resultadosCobertos: o.filter(covered).length,
  };
}
const withPct = r => ({ ...r, c0: pct(r.comandosCobertos, r.comandos), c1: pct(r.resultadosCobertos, r.resultados) });

// ---------------------------------------------------------------------------
// 6. Tabelas
// ---------------------------------------------------------------------------
const perFile = srcFiles.filter(f => fileIndex[f]).map(file => {
  const fm = [...methods.values()].filter(m => m.file === file);
  return {
    arquivo: `src/${file}`,
    ...withPct(summarize(statements.filter(s => s.file === file), outcomes.filter(o => o.file === file))),
    metodos: fm.length,
    metodosExecutados: fm.filter(m => m.calls > 0).length,
  };
});
const total = {
  arquivo: 'TOTAL src/',
  ...withPct(summarize(statements, outcomes)),
  metodos: methods.size,
  metodosExecutados: [...methods.values()].filter(m => m.calls > 0).length,
};

const ownerKeys = new Set([...statements, ...outcomes].map(x => `${x.file}|${x.owner}`));
const perMethod = [...ownerKeys].map(key => {
  const [file, owner] = key.split('|');
  const meta = methods.get(key);
  return {
    arquivo: `src/${file}`,
    metodo: owner,
    linha: meta?.line ?? 1,
    chamadas: meta ? meta.calls : null,
    ...withPct(summarize(
      statements.filter(s => s.file === file && s.owner === owner),
      outcomes.filter(o => o.file === file && o.owner === owner),
    )),
  };
}).sort((a, b) => a.arquivo.localeCompare(b.arquivo) || a.linha - b.linha);

// Ranking: métodos "relevantes" (pelo menos 4 resultados de decisão, ou seja, 2+ decisões) que
// não estão 100% cobertos, do menor C1 para o maior; empate -> mais resultados descobertos primeiro.
const MIN_OUTCOMES = 4;
const ranking = perMethod
  .filter(m => m.metodo !== MODULE_LEVEL && m.resultados >= MIN_OUTCOMES && m.resultadosCobertos < m.resultados)
  .sort((a, b) => a.c1 - b.c1 || (b.resultados - b.resultadosCobertos) - (a.resultados - a.resultadosCobertos) || a.c0 - b.c0);

const tsv = (header, rows) => [header.join('\t'), ...rows.map(r => r.join('\t'))].join('\n') + '\n';
const num = v => (v === null ? '' : v.toFixed(2));

writeFileSync(join(OUT, 'cobertura-por-arquivo.tsv'), tsv(
  ['arquivo', 'comandos', 'comandos_cobertos', 'C0_%', 'decisoes', 'resultados', 'resultados_cobertos', 'C1_%', 'metodos', 'metodos_executados'],
  [...perFile, total].map(r => [r.arquivo, r.comandos, r.comandosCobertos, num(r.c0), r.decisoes, r.resultados, r.resultadosCobertos, num(r.c1), r.metodos, r.metodosExecutados]),
));
writeFileSync(join(OUT, 'cobertura-por-metodo.tsv'), tsv(
  ['arquivo', 'metodo', 'linha', 'chamadas', 'comandos', 'comandos_cobertos', 'C0_%', 'decisoes', 'resultados', 'resultados_cobertos', 'C1_%'],
  perMethod.map(r => [r.arquivo, r.metodo, r.linha, r.chamadas ?? '', r.comandos, r.comandosCobertos, num(r.c0), r.decisoes, r.resultados, r.resultadosCobertos, num(r.c1)]),
));
writeFileSync(join(OUT, 'nao-cobertos.tsv'), tsv(
  ['arquivo', 'linha', 'metodo', 'criterio', 'tipo', 'resultado_nao_executado', 'codigo'],
  [
    ...statements.filter(s => measurable(s) && !covered(s)).map(s => [`src/${s.file}`, s.line, s.owner, 'C0', 'comando', '', s.code]),
    ...outcomes.filter(o => measurable(o) && !covered(o)).map(o => [`src/${o.file}`, o.line, o.owner, 'C1', o.kind, o.label, o.code]),
  ].sort((a, b) => a[0].localeCompare(b[0]) || a[1] - b[1] || a[3].localeCompare(b[3])),
));

// Quantos resultados de C1 vêm de cada tipo de decisão (para discutir a definição no relatório).
const byKind = {};
for (const o of outcomes.filter(measurable)) {
  byKind[o.kind] ??= { resultados: 0, cobertos: 0 };
  byKind[o.kind].resultados++;
  if (covered(o)) byKind[o.kind].cobertos++;
}

// Tabela do próprio Node (lcov), por arquivo de src/, só para comparação.
const nodeLcov = readFileSync(join(OUT, 'node-coverage.lcov'), 'utf8');
const nodeReport = nodeLcov.split('end_of_record').map(rec => {
  const sfm = rec.match(/^SF:(.*)$/m);
  if (!sfm) return null;
  const path = sfm[1].trim().replaceAll('\\', '/');
  if (!path.startsWith('src/')) return null;
  const get = tag => Number(rec.match(new RegExp(`^${tag}:(\\d+)$`, 'm'))?.[1] ?? 0);
  return { arquivo: path, linhas: pct(get('LH'), get('LF')), ramos: pct(get('BRH'), get('BRF')), funcoes: pct(get('FNH'), get('FNF')) };
}).filter(Boolean).sort((a, b) => a.arquivo.localeCompare(b.arquivo));

const testSummary = {};
for (const m of readFileSync(join(OUT, 'execucao-testes.log'), 'utf8').matchAll(/^ℹ (tests|suites|pass|fail|cancelled|skipped|todo) (\d+)/gm)) {
  testSummary[m[1]] = Number(m[2]);
}

const gitCommit = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();
const resumo = {
  commit: gitCommit,
  versaoMarked: JSON.parse(readFileSync('package.json', 'utf8')).version,
  node: process.version,
  comandoTestes: `NODE_V8_COVERAGE=<pasta temporária> NODE_OPTIONS=--enable-source-maps node ${testArgs.join(' ').replaceAll(OUT, 'raio-x/evidencias/etapa3').replaceAll('\\', '/')}`,
  testes: testSummary,
  falhasSoPorTempoComCobertura: timeFailures,
  processosComBundle: processesWithBundle,
  arquivosSoDeTipos: typeOnlyFiles.map(f => `src/${f}`),
  mapeamento: mappingStats,
  posicoesNaoConferidas: unverifiedPositions,
  semMapeamento: {
    comandos: unmappedStatements.map(s => `src/${s.file}:${s.line} ${s.code}`),
    resultados: unmappedOutcomes.map(o => `src/${o.file}:${o.line} ${o.kind} ${o.label}`),
  },
  total,
  porArquivo: perFile,
  c1PorTipoDeDecisao: byKind,
  rankingMenorCobertura: ranking.slice(0, 15),
  relatorioDoNode: nodeReport,
};
writeFileSync(join(OUT, 'resumo.json'), JSON.stringify(resumo, null, 2) + '\n');

// Tabelas em Markdown, prontas para o relatório.
const mdRow = cells => `| ${cells.join(' | ')} |`;
const tabelas = [
  '<!-- Gerado por raio-x/scripts/etapa3-cobertura.mjs. Não editar à mão. -->',
  '',
  '### Cobertura por arquivo de `src/`',
  '',
  mdRow(['Arquivo', 'Comandos (cob./total)', '**C0**', 'Decisões', 'Resultados (cob./total)', '**C1**', 'Métodos executados']),
  mdRow(['---', '---:', '---:', '---:', '---:', '---:', '---:']),
  ...[...perFile, total].map(r => mdRow([
    r === total ? '**TOTAL**' : `\`${r.arquivo}\``,
    `${r.comandosCobertos}/${r.comandos}`, `**${fmtPct(r.c0)}**`, r.decisoes,
    `${r.resultadosCobertos}/${r.resultados}`, `**${fmtPct(r.c1)}**`, `${r.metodosExecutados}/${r.metodos}`,
  ])),
  '',
  `### Métodos com menor cobertura (pelo menos ${MIN_OUTCOMES} resultados de decisão, ordenados por C1)`,
  '',
  mdRow(['#', 'Método', 'Arquivo:linha', 'Chamadas', 'C0', 'C1', 'Resultados descobertos']),
  mdRow(['---:', '---', '---', '---:', '---:', '---:', '---:']),
  ...ranking.slice(0, 15).map((m, i) => mdRow([
    i + 1, `\`${m.metodo}\``, `\`${m.arquivo}:${m.linha}\``, m.chamadas ?? '—',
    fmtPct(m.c0), fmtPct(m.c1), m.resultados - m.resultadosCobertos,
  ])),
  '',
  '### C1 por tipo de decisão',
  '',
  mdRow(['Tipo', 'Resultados cobertos/total', 'C1']),
  mdRow(['---', '---:', '---:']),
  ...Object.entries(byKind).sort((a, b) => b[1].resultados - a[1].resultados)
    .map(([k, v]) => mdRow([`\`${k}\``, `${v.cobertos}/${v.resultados}`, fmtPct(pct(v.cobertos, v.resultados))])),
  '',
  '### Relatório do próprio Node (`node-coverage.lcov`), só para comparação',
  '',
  mdRow(['Arquivo', 'Linhas', 'Ramos', 'Funções']),
  mdRow(['---', '---:', '---:', '---:']),
  ...nodeReport.map(r => mdRow([`\`${r.arquivo}\``, fmtPct(r.linhas), fmtPct(r.ramos), fmtPct(r.funcoes)])),
  '',
];
writeFileSync(join(OUT, 'tabelas.md'), tabelas.join('\n'));

// ---------------------------------------------------------------------------
// 7. Gráfico: barras horizontais agrupadas, C0 e C1 por arquivo (eixo único 0-100%)
// ---------------------------------------------------------------------------
// Cores: slots 1 e 2 da paleta categórica validada (azul #257de0, laranja #f47230). O laranja fica
// abaixo de 3:1 de contraste no fundo branco, por isso toda barra traz o valor escrito ao lado.
// Arquivos sem nenhuma decisão (C1 indefinido) vão para o fim, sem barra de C1.
const rows = [...perFile].sort((a, b) => (a.c1 ?? Infinity) - (b.c1 ?? Infinity) || a.c0 - b.c0);
const W = 960, left = 190, right = 80, top = 92, rowH = 46, barH = 14, gap = 2;
const plotW = W - left - right;
const H = top + rows.length * rowH + 50;
const x = v => left + (plotW * v) / 100;
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const bar = (y, v, color, label) => {
  const w = Math.max(x(v) - left, 4);
  // Barra com ponta arredondada (4px) só no fim; a base fica reta, ancorada no eixo.
  return `<path d="M${left},${y}h${w - 4}a4,4 0 0 1 4,4v${barH - 8}a4,4 0 0 1 -4,4h${-(w - 4)}z" fill="${color}"><title>${esc(label)}</title></path>`
    + `<text x="${left + w + 6}" y="${y + barH - 3}" font-size="12" fill="#191919">${fmtPct(v)}</text>`;
};
const grid = [0, 25, 50, 75, 100].map(v => `<line x1="${x(v)}" y1="${top - 8}" x2="${x(v)}" y2="${top + rows.length * rowH - 8}" stroke="${v === 0 ? '#c2c2c2' : '#e7e7e7'}"/>`
  + `<text x="${x(v)}" y="${top + rows.length * rowH + 10}" font-size="12" fill="#666666" text-anchor="middle">${v}%</text>`).join('');
const bars = rows.map((r, i) => {
  const y = top + i * rowH;
  return `<text x="${left - 12}" y="${y + barH + 4}" font-size="13" fill="#191919" text-anchor="end">${esc(r.arquivo.replace('src/', ''))}</text>`
    + bar(y, r.c0, '#257de0', `${r.arquivo} C0 ${fmtPct(r.c0)} (${r.comandosCobertos}/${r.comandos} comandos)`)
    + (r.c1 === null
      ? `<text x="${left + 6}" y="${y + barH + gap + barH - 3}" font-size="12" fill="#666666">C1: sem decisões no arquivo</text>`
      : bar(y + barH + gap, r.c1, '#f47230', `${r.arquivo} C1 ${fmtPct(r.c1)} (${r.resultadosCobertos}/${r.resultados} resultados)`));
}).join('');
const legend = `<rect x="${left}" y="52" width="12" height="12" rx="2" fill="#257de0"/><text x="${left + 18}" y="62" font-size="12" fill="#666666">C0 — comandos executados</text>`
  + `<rect x="${left + 210}" y="52" width="12" height="12" rx="2" fill="#f47230"/><text x="${left + 228}" y="62" font-size="12" fill="#666666">C1 — resultados de decisão executados</text>`;
writeFileSync(join(OUT, 'cobertura.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Arial, sans-serif">`
  + `<rect width="${W}" height="${H}" fill="#fff"/>`
  + `<text x="24" y="32" font-size="18" font-weight="600" fill="#191919">Cobertura C0 e C1 por arquivo de src/ — marked ${resumo.versaoMarked}</text>`
  + `<text x="${W - 24}" y="32" font-size="12" fill="#666666" text-anchor="end">Total: C0 ${fmtPct(total.c0)} · C1 ${fmtPct(total.c1)}</text>`
  + legend + grid + bars
  + `<text x="24" y="${H - 12}" font-size="11" fill="#666666">Fonte: node raio-x/scripts/etapa3-cobertura.mjs (test:specs + test:unit, cobertura do V8). Ordenado do menor C1 para o maior.</text>`
  + '</svg>\n');

console.log(JSON.stringify({ testes: testSummary, total, mapeamento: mappingStats, semMapeamento: { comandos: unmappedStatements.length, resultados: unmappedOutcomes.length } }, null, 2));
