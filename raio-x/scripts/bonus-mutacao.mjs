/**
 * Bônus: teste de mutação do Marked.onError (src/Instance.ts) antes e depois dos testes da Etapa 7.
 *
 * Este script NÃO roda o Stryker: ele lê os relatórios JSON que o Stryker gerou e monta as tabelas do
 * relatório. Para gerar os relatórios (cada rodada leva uns 4 minutos):
 *
 *   npm ci
 *   npm install --no-save @stryker-mutator/core@10.1.1
 *   npx stryker run raio-x/stryker/antes.config.json      -> reports/mutacao/antes/
 *   npx stryker run raio-x/stryker/depois.config.json     -> reports/mutacao/depois/
 *   npx stryker run raio-x/stryker/proposta.config.json   -> reports/mutacao/proposta/
 *   node raio-x/scripts/bonus-mutacao.mjs
 *
 * As três rodadas mutam o mesmo trecho (src/Instance.ts, linhas 384-403) e só mudam a lista de
 * arquivos de teste:
 *   antes     a suíte oficial da v18.2.1 (especificações + os 6 arquivos de test/unit);
 *   depois    a mesma suíte + os 5 testes da Etapa 7 como entraram no commit 8c365c57 (cópia congelada
 *             em raio-x/stryker/etapa7/, porque o arquivo oficial foi ajustado depois);
 *   proposta  a mesma suíte + test/unit/onError.test.js já ajustado com as 2 asserções que este bônus
 *             propôs para matar os sobreviventes do "depois".
 *
 * Execuções anteriores, se existirem em reports/mutacao/primeira-versao/<rodada>[-execucaoN]/, entram
 * só na tabela de estabilidade (o mesmo mutante morre em todas as execuções?).
 *
 * Saída: raio-x/evidencias/bonus-mutacao/ (mutantes.tsv, execucoes.tsv, resumo.json, tabelas.md)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const REPORTS = join(ROOT, 'reports/mutacao');
const OUT = join(ROOT, 'raio-x/evidencias/bonus-mutacao');
const ALVO = 'src/Instance.ts';
const RODADAS = ['antes', 'depois', 'proposta'];

const MUTADORES = {
  BlockStatement: 'esvazia o bloco',
  StringLiteral: 'troca a string',
  ConditionalExpression: 'fixa a condição',
  BooleanLiteral: 'inverte o booleano',
};

const fonte = readFileSync(join(ROOT, ALVO), 'utf8').split('\n');

function lerRelatorio(arquivo) {
  const json = JSON.parse(readFileSync(arquivo, 'utf8'));
  const chave = Object.keys(json.files).find((f) => f.replaceAll('\\', '/').endsWith(ALVO));
  if (!chave) throw new Error(`${arquivo} não tem mutantes de ${ALVO}`);
  return json.files[chave].mutants
    .map((m) => ({ ...m, id: Number(m.id) }))
    .sort((a, b) => a.id - b.id);
}

/**
 * Nomes dos testes que falharam com o mutante ativo. O command runner só guarda a saída TAP do
 * `node --test`, em que um `describe` também aparece como "not ok" (depois dos filhos e com indentação
 * menor). Um "not ok" é um teste de verdade (folha) quando o resultado anterior não é mais indentado.
 */
function testesQueFalharam(tap = '') {
  const nomes = [];
  let indentAnterior = -1;
  for (const linha of tap.split('\n')) {
    const r = /^(\s*)(not ok|ok) \d+ - (.*)$/.exec(linha);
    if (!r) continue;
    const indent = r[1].length;
    if (r[2] === 'not ok' && indentAnterior <= indent) {
      nomes.push(r[3].replace(/\s+#.*$/, '').trim());
    }
    indentAnterior = indent;
  }
  return [...new Set(nomes)];
}

/** Trecho original que o mutante substitui (só a primeira linha, se o trecho tiver várias). */
function original(m) {
  const { start, end } = m.location;
  const primeira = fonte[start.line - 1];
  if (start.line === end.line) return primeira.slice(start.column - 1, end.column - 1);
  return primeira.slice(start.column - 1).trimEnd() + ' …';
}

const placar = (mutantes) => {
  const conta = (s) => mutantes.filter((m) => m.status === s).length;
  const mortos = conta('Killed');
  const timeout = conta('Timeout');
  const sobreviventes = conta('Survived');
  const semCobertura = conta('NoCoverage');
  const detectados = mortos + timeout;
  const validos = detectados + sobreviventes + semCobertura;
  return {
    total: mutantes.length,
    mortos,
    timeout,
    sobreviventes,
    semCobertura,
    erros: mutantes.length - validos,
    score: validos ? +(100 * detectados / validos).toFixed(2) : null,
  };
};

const pct = (n) => n.toFixed(2).replace('.', ',') + '%';
const tsv = (linhas) => linhas.map((l) => l.join('\t')).join('\n') + '\n';

// 1. As três rodadas finais.
const finais = {};
for (const r of RODADAS) {
  const arquivo = join(REPORTS, r, 'mutation.json');
  if (!existsSync(arquivo)) throw new Error(`Falta ${arquivo}: rode o Stryker antes (ver o topo do script).`);
  finais[r] = lerRelatorio(arquivo);
}
const ids = finais.antes.map((m) => m.id);
for (const r of RODADAS) {
  const outros = finais[r].map((m) => `${m.id}:${m.mutatorName}:${m.replacement}`).join();
  const base = finais.antes.map((m) => `${m.id}:${m.mutatorName}:${m.replacement}`).join();
  if (outros !== base) throw new Error(`A rodada "${r}" não tem os mesmos mutantes da rodada "antes".`);
}

// 2. Tabela de mutantes.
const linhasMutantes = [[
  'id', 'linha', 'mutador', 'original', 'mutante', 'antes', 'depois', 'proposta',
  'mataram_antes', 'mataram_depois', 'mataram_proposta',
]];
for (const id of ids) {
  const [a, d, p] = RODADAS.map((r) => finais[r].find((m) => m.id === id));
  linhasMutantes.push([
    id,
    `${a.location.start.line}:${a.location.start.column}`,
    a.mutatorName,
    original(a),
    a.replacement.replaceAll('\n', ' '),
    a.status,
    d.status,
    p.status,
    ...[a, d, p].map((m) => (m.status === 'Killed' ? testesQueFalharam(m.statusReason).join(' | ') : '')),
  ]);
}

// 3. Estabilidade: todas as execuções de cada rodada (finais + primeira versão).
const execucoes = [];
for (const r of RODADAS) execucoes.push({ rodada: r, execucao: 'final', mutantes: finais[r] });
const pastaAntiga = join(REPORTS, 'primeira-versao');
if (existsSync(pastaAntiga)) {
  for (const nome of readdirSync(pastaAntiga).sort()) {
    const arquivo = join(pastaAntiga, nome, 'mutation.json');
    if (!existsSync(arquivo)) continue;
    const [rodada, sufixo] = nome.split('-');
    execucoes.push({ rodada, execucao: `primeira versão${sufixo ? ' ' + sufixo : ''}`, mutantes: lerRelatorio(arquivo) });
  }
}
const linhasExecucoes = [['rodada', 'execucao', 'mortos', 'sobreviventes', 'score_pct', 'ids_mortos', 'testes_que_falharam_fora_do_alvo']];
for (const e of execucoes) {
  const p = placar(e.mutantes);
  const mortos = e.mutantes.filter((m) => m.status === 'Killed');
  // Um teste que não exercita o onError (por exemplo, o limite de 1 s de um caso de ReDoS) não pode
  // matar um mutante do onError: se ele aparecer, a morte foi uma falha intermitente.
  const fora = [...new Set(mortos.flatMap((m) => testesQueFalharam(m.statusReason)
    .filter((n) => /redos|masking|took too long|should pass$/i.test(n))
    .map((n) => `mutante ${m.id}: ${n}`)))];
  linhasExecucoes.push([e.rodada, e.execucao, p.mortos, p.sobreviventes, p.score, mortos.map((m) => m.id).join(','), fora.join(' | ')]);
}

// 4. Resumo e tabelas em Markdown.
const placares = Object.fromEntries(RODADAS.map((r) => [r, placar(finais[r])]));
const resumo = {
  alvo: `${ALVO}, método Marked.onError (linhas 384-403)`,
  ferramenta: 'StrykerJS @stryker-mutator/core 10.1.1, command runner, coverageAnalysis off',
  versaoMedida: '73d5116d (v18.2.1) + test/unit/onError.test.js (Etapa 7)',
  placares,
  sobreviventes: Object.fromEntries(RODADAS.map((r) => [r, finais[r].filter((m) => m.status === 'Survived').map((m) => m.id)])),
  execucoes: linhasExecucoes.slice(1).map(([rodada, execucao, mortos, sobreviventes, score, idsMortos, fora]) => ({
    rodada, execucao, mortos, sobreviventes, score, idsMortos, falhasForaDoAlvo: fora,
  })),
};

const md = [];
md.push('## Placar por rodada', '');
md.push('| Rodada | Testes | Mutantes | Mortos | Sobreviventes | Mutation score |');
md.push('| --- | --- | ---: | ---: | ---: | ---: |');
const descricao = {
  antes: 'suíte oficial da v18.2.1',
  depois: '+ `onError.test.js` (Etapa 7)',
  proposta: '+ `onError.test.js` ajustado (2 asserções)',
};
for (const r of RODADAS) {
  const p = placares[r];
  md.push(`| ${r} | ${descricao[r]} | ${p.total} | ${p.mortos} | ${p.sobreviventes} | **${pct(p.score)}** |`);
}
md.push('', '## Os 16 mutantes', '');
md.push('| # | Linha | Mutação | Original → mutante | Antes | Depois | Proposta |');
md.push('| ---: | --- | --- | --- | :---: | :---: | :---: |');
const simbolo = { Killed: 'morto', Survived: '**vivo**', Timeout: 'timeout', NoCoverage: 'sem cobertura' };
for (const l of linhasMutantes.slice(1)) {
  const [id, linha, mutador, orig, mut, a, d, p] = l;
  const curto = (s) => '`' + String(s).replaceAll('|', '\\|').slice(0, 45) + (String(s).length > 45 ? '…' : '') + '`';
  md.push(`| ${id} | ${linha} | ${MUTADORES[mutador] ?? mutador} | ${curto(orig)} → ${curto(mut)} | ${simbolo[a] ?? a} | ${simbolo[d] ?? d} | ${simbolo[p] ?? p} |`);
}
md.push('', '## Estabilidade (todas as execuções)', '');
md.push('| Rodada | Execução | Mortos | Score | Mutantes mortos | Falha fora do alvo |');
md.push('| --- | --- | ---: | ---: | --- | --- |');
for (const [rodada, execucao, mortos, , score, idsMortos, fora] of linhasExecucoes.slice(1)) {
  md.push(`| ${rodada} | ${execucao} | ${mortos} | ${pct(score)} | ${idsMortos} | ${fora || '—'} |`);
}

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'mutantes.tsv'), tsv(linhasMutantes));
writeFileSync(join(OUT, 'execucoes.tsv'), tsv(linhasExecucoes));
writeFileSync(join(OUT, 'resumo.json'), JSON.stringify(resumo, null, 2) + '\n');
writeFileSync(join(OUT, 'tabelas.md'), md.join('\n') + '\n');

for (const r of RODADAS) {
  const p = placares[r];
  console.log(`${r.padEnd(9)} ${p.mortos}/${p.total} mortos, ${p.sobreviventes} vivos, score ${pct(p.score)}`);
}
console.log('saída em', OUT);
