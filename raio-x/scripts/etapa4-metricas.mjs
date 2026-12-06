/**
 * Etapa 4: métricas de projeto (LCOM, CBO e complexidade ciclomática) do marked v18.2.1.
 *
 * Definições usadas: as do livro "Engenharia de Software Moderna" (Marco Tulio Valente),
 * capítulo 5, seção 5.7 (https://engsoftmoderna.info/cap5.html):
 *
 *   LCOM (LCOM1, Chidamber e Kemerer): número de pares não ordenados de métodos (f1, f2) da
 *   classe cujos conjuntos de atributos acessados A(f1) e A(f2) são disjuntos. Construtores e
 *   getters/setters não entram.
 *
 *   CBO: número de classes das quais a classe A depende. A depende de B quando chama um método
 *   de B, acessa um atributo público de B, herda de B, declara variável local, parâmetro ou tipo
 *   de retorno do tipo B, captura ou levanta exceção do tipo B, ou cria um objeto do tipo B.
 *   Classes da biblioteca padrão contam como as do próprio sistema.
 *
 *   CC: número de comandos de decisão em uma função + 1, "onde comandos de decisão podem ser
 *   if, while, case, for, etc.".
 *
 * O código é lido com o compilador do TypeScript (dependência de desenvolvimento do projeto), com
 * o verificador de tipos para resolver a que declaração cada nome se refere. Para a comparação
 * pedida pela Regra 6, a regra `complexity` do ESLint roda sobre o mesmo código com os tipos
 * apagados por `stripTypeScriptTypes` do Node, que preserva linhas e colunas.
 *
 * Uso (na raiz do repositório): node raio-x/scripts/etapa4-metricas.mjs
 * Saída: raio-x/evidencias/etapa4/
 */
import ts from 'typescript';
import { Linter } from 'eslint';
import { stripTypeScriptTypes } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = join(ROOT, 'src');
const OUT = join(ROOT, 'raio-x/evidencias/etapa4');
const require = createRequire(import.meta.url);
const slash = (p) => p.replaceAll('\\', '/');

// ---------------------------------------------------------------------------
// 1. Unidades de análise
// ---------------------------------------------------------------------------
// Os arquivos com classe usam a classe como unidade. Os arquivos sem classe (funções e constantes
// exportadas) usam o módulo ES como unidade equivalente: um módulo ES é carregado uma vez e guarda
// estado próprio, como uma classe com uma única instância. Os arquivos só de tipos não têm métodos,
// atributos nem código executável, e por isso não têm LCOM nem CC; os tipos declarados neles contam
// como dependências no CBO de quem os usa.
const CLASS_UNITS = {
  'Hooks.ts': '_Hooks',
  'Instance.ts': 'Marked',
  'Lexer.ts': '_Lexer',
  'Parser.ts': '_Parser',
  'Renderer.ts': '_Renderer',
  'TextRenderer.ts': '_TextRenderer',
  'Tokenizer.ts': '_Tokenizer',
};
const MODULE_UNITS = ['defaults.ts', 'helpers.ts', 'marked.ts', 'rules.ts'];
const TYPE_ONLY = ['MarkedOptions.ts', 'Tokens.ts'];

const srcFiles = readdirSync(SRC).filter((f) => f.endsWith('.ts')).sort();
const classified = [...Object.keys(CLASS_UNITS), ...MODULE_UNITS, ...TYPE_ONLY].sort();
if (JSON.stringify(srcFiles) !== JSON.stringify(classified)) {
  throw new Error(`arquivos de src/ fora da classificação: ${srcFiles.join(', ')}`);
}

const config = ts.getParsedCommandLineOfConfigFile(join(ROOT, 'tsconfig.json'), {}, {
  ...ts.sys,
  onUnRecoverableConfigFileDiagnostic(d) { throw new Error(ts.flattenDiagnosticMessageText(d.messageText, '\n')); },
});
const program = ts.createProgram(srcFiles.map((f) => join(SRC, f)), config.options);
const checker = program.getTypeChecker();
const SRC_PREFIX = slash(SRC) + '/';
const isSrc = (sf) => slash(sf.fileName).startsWith(SRC_PREFIX);
const fileOf = (sf) => slash(sf.fileName).slice(SRC_PREFIX.length);
const sourceFile = Object.fromEntries(program.getSourceFiles().filter(isSrc).map((sf) => [fileOf(sf), sf]));
const lineOf = (node) => {
  const sf = node.getSourceFile();
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
};

// Confere que os arquivos "só de tipos" de fato não têm código executável.
const isTypeOnlyStatement = (st) => ts.isInterfaceDeclaration(st)
  || ts.isTypeAliasDeclaration(st)
  || (ts.isImportDeclaration(st) && (st.importClause?.isTypeOnly
    || st.importClause?.namedBindings?.elements?.every((e) => e.isTypeOnly)))
  || (ts.isExportDeclaration(st) && st.isTypeOnly)
  || (ts.isModuleDeclaration(st) && st.body && ts.isModuleBlock(st.body) && st.body.statements.every(isTypeOnlyStatement));
for (const f of TYPE_ONLY) {
  const bad = sourceFile[f].statements.filter((st) => !isTypeOnlyStatement(st));
  if (bad.length) throw new Error(`${f} tem código executável na linha ${lineOf(bad[0])}`);
}

const classDecl = (file) => sourceFile[file].statements
  .find((st) => ts.isClassDeclaration(st) && st.name?.text === CLASS_UNITS[file]);
for (const f of Object.keys(CLASS_UNITS)) {
  if (!classDecl(f)) throw new Error(`classe ${CLASS_UNITS[f]} não encontrada em ${f}`);
}

// ---------------------------------------------------------------------------
// 2. Funções e seus nomes
// ---------------------------------------------------------------------------
// Só funções com corpo: as assinaturas de sobrecarga do TypeScript (`blockTokens(src): Token[];`)
// não são código, somem no JavaScript gerado e não podem contar como métodos.
const isFunctionLike = (n) => (ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n)
  || ts.isConstructorDeclaration(n) || ts.isGetAccessorDeclaration(n) || ts.isSetAccessorDeclaration(n)
  || ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && n.body !== undefined;
const nameText = (name) => (name && (ts.isIdentifier(name) || ts.isPrivateIdentifier(name) || ts.isStringLiteral(name))
  ? name.text
  : name?.getText());

const isTopLevelVariable = (d) => ts.isVariableDeclaration(d) && ts.isVariableDeclarationList(d.parent)
  && ts.isVariableStatement(d.parent.parent) && ts.isSourceFile(d.parent.parent.parent);

/** Nome de quem guarda um objeto literal: `other` em `const other = { ... }`. */
function objectOwner(obj) {
  const p = obj.parent;
  if (ts.isVariableDeclaration(p)) return nameText(p.name);
  if (ts.isPropertyAssignment(p)) return `${objectOwner(p.parent)}.${nameText(p.name)}`;
  if (ts.isAsExpression(p) || ts.isSatisfiesExpression(p) || ts.isParenthesizedExpression(p)) return objectOwner(p);
  return '(objeto)';
}

/**
 * Nome de um membro de classe. Os estáticos ganham o sufixo "(estático)" porque algumas classes têm
 * um método estático e um de instância com o mesmo nome (`_Parser.parse`, `_Lexer.lex`), que são
 * funções diferentes.
 */
function memberName(m) {
  const prefix = ts.isGetAccessorDeclaration(m) ? 'get ' : ts.isSetAccessorDeclaration(m) ? 'set ' : '';
  const isStatic = ts.getModifiers(m)?.some((x) => x.kind === ts.SyntaxKind.StaticKeyword);
  return `${prefix}${nameText(m.name)}${isStatic ? ' (estático)' : ''}`;
}

/**
 * Nome de uma função, ou null quando ela é anônima (callback, IIFE). As anônimas contam dentro da
 * função nomeada que as contém, porque o livro mede "o código de uma função ou método".
 */
function functionName(fn) {
  const p = fn.parent;
  if (ts.isFunctionDeclaration(fn)) return nameText(fn.name) ?? 'default';
  if (ts.isClassDeclaration(p) || ts.isClassExpression(p)) {
    const cls = nameText(p.name) ?? '(classe)';
    if (ts.isConstructorDeclaration(fn)) return `${cls}.constructor`;
    return `${cls}.${memberName(fn)}`;
  }
  if (ts.isObjectLiteralExpression(p)) return `${objectOwner(p)}.${nameText(fn.name)}`;
  if (ts.isVariableDeclaration(p) && p.initializer === fn) return nameText(p.name);
  if (ts.isPropertyDeclaration(p) && p.initializer === fn) return `${nameText(p.parent.name)}.${nameText(p.name)}`;
  if (ts.isPropertyAssignment(p) && p.initializer === fn) return `${objectOwner(p.parent)}.${nameText(p.name)}`;
  if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.EqualsToken && p.right === fn) {
    return p.left.getText();
  }
  return null;
}

/** Unidade (classe ou módulo) dona de um nó. */
function unitOf(node) {
  const file = fileOf(node.getSourceFile());
  if (MODULE_UNITS.includes(file)) return file;
  const cls = classDecl(file);
  if (cls && node.pos >= cls.pos && node.end <= cls.end) return CLASS_UNITS[file];
  return `${file} (fora da classe)`;
}

// ---------------------------------------------------------------------------
// 3. Complexidade ciclomática
// ---------------------------------------------------------------------------
// Cada "unidade de contagem" é uma função ou um inicializador de campo de classe (o ESLint mede
// esses inicializadores à parte). As decisões são contadas por tipo, sem descer em funções aninhadas.
const BOOK = ['if', 'while', 'do', 'for', 'for-in', 'for-of', 'case'];
const OPERATORS = ['?:', '&&', '||', '??', '&&= ||= ??=', 'catch'];
const ESLINT_ONLY = ['parâmetro padrão', '?.'];
const KINDS = [...BOOK, ...OPERATORS, ...ESLINT_ONLY];

function decisionKind(n) {
  switch (n.kind) {
    case ts.SyntaxKind.IfStatement: return 'if';
    case ts.SyntaxKind.WhileStatement: return 'while';
    case ts.SyntaxKind.DoStatement: return 'do';
    case ts.SyntaxKind.ForStatement: return 'for';
    case ts.SyntaxKind.ForInStatement: return 'for-in';
    case ts.SyntaxKind.ForOfStatement: return 'for-of';
    case ts.SyntaxKind.CaseClause: return 'case';
    case ts.SyntaxKind.ConditionalExpression: return '?:';
    case ts.SyntaxKind.CatchClause: return 'catch';
    case ts.SyntaxKind.BinaryExpression: {
      const op = n.operatorToken.kind;
      if (op === ts.SyntaxKind.AmpersandAmpersandToken) return '&&';
      if (op === ts.SyntaxKind.BarBarToken) return '||';
      if (op === ts.SyntaxKind.QuestionQuestionToken) return '??';
      if (op === ts.SyntaxKind.AmpersandAmpersandEqualsToken || op === ts.SyntaxKind.BarBarEqualsToken
        || op === ts.SyntaxKind.QuestionQuestionEqualsToken) return '&&= ||= ??=';
      return null;
    }
    case ts.SyntaxKind.Parameter:
    case ts.SyntaxKind.BindingElement:
      return n.initializer ? 'parâmetro padrão' : null;
    case ts.SyntaxKind.PropertyAccessExpression:
    case ts.SyntaxKind.ElementAccessExpression:
    case ts.SyntaxKind.CallExpression:
      return n.questionDotToken ? '?.' : null;
    default: return null;
  }
}

const countUnits = []; // { node, file, kind: 'função' | 'campo', counts, named, owner }
function countOwn(root) {
  const counts = Object.fromEntries(KINDS.map((k) => [k, 0]));
  const visit = (n) => {
    if (n !== root && (isFunctionLike(n) || (ts.isPropertyDeclaration(n) && n.initializer))) return;
    const k = decisionKind(n);
    if (k) counts[k]++;
    ts.forEachChild(n, visit);
  };
  visit(root);
  return counts;
}
const sum = (counts, kinds) => kinds.reduce((s, k) => s + counts[k], 0);

for (const file of srcFiles.filter((f) => !TYPE_ONLY.includes(f))) {
  const sf = sourceFile[file];
  const moduleLevel = { node: sf, file, kind: 'módulo', counts: countOwn(sf), named: `(nível do módulo ${file})` };
  countUnits.push(moduleLevel);
  const visit = (n, owner) => {
    let next = owner;
    if (isFunctionLike(n) || (ts.isPropertyDeclaration(n) && n.initializer)) {
      const isField = !isFunctionLike(n);
      let own = isField ? `${nameText(n.parent.name)}.(campo ${nameText(n.name)})` : functionName(n);
      // Função nomeada declarada dentro de outra função (ex.: `const parse = ...` dentro de
      // `parseMarkdown`): leva o nome da função externa, para não parecer uma função solta.
      if (own && ts.isVariableDeclaration(n.parent) && !isTopLevelVariable(n.parent) && !owner.startsWith('(nível')) {
        own = `${owner} › ${own}`;
      }
      next = own ?? owner;
      countUnits.push({ node: n, file, kind: isField ? 'campo' : 'função', counts: countOwn(n), named: next });
    }
    ts.forEachChild(n, (c) => visit(c, next));
  };
  ts.forEachChild(sf, (c) => visit(c, moduleLevel.named));
}

// Agrega por função nomeada: a própria função mais as anônimas que ela contém.
const named = new Map();
for (const u of countUnits) {
  if (u.kind === 'módulo' && u.node !== u.node.getSourceFile()) continue;
  let entry = named.get(u.named);
  if (!entry) {
    entry = {
      nome: u.named,
      arquivo: u.file,
      linha: null,
      unidade: null,
      tipo: null,
      counts: Object.fromEntries(KINDS.map((k) => [k, 0])),
      anonimas: 0,
      eslintReal: 0,
      eslintPartes: 0,
    };
    named.set(u.named, entry);
  }
  const isSelf = u.kind === 'módulo' || (u.kind === 'campo') || functionName(u.node) !== null;
  if (isSelf && entry.linha === null) {
    entry.linha = u.kind === 'módulo' ? null : lineOf(u.node);
    entry.unidade = u.kind === 'módulo' ? (MODULE_UNITS.includes(u.file) ? u.file : `${u.file} (fora da classe)`) : unitOf(u.node);
    entry.tipo = u.kind;
  }
  if (!isSelf) entry.anonimas++;
  for (const k of KINDS) entry.counts[k] += u.counts[k];
}

// ---------------------------------------------------------------------------
// 4. Comparação com a regra `complexity` do ESLint
// ---------------------------------------------------------------------------
// O ESLint mede cada função (inclusive as anônimas) e cada inicializador de campo separadamente.
// Cada mensagem é ligada à menor unidade de contagem que contém a posição informada.
const linter = new Linter({ configType: 'flat' });
const eslintConfig = [{
  files: ['**/*.js'],
  languageOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  rules: { complexity: ['error', { max: 0 }] },
}];
const comparison = [];
for (const file of srcFiles.filter((f) => !TYPE_ONLY.includes(f))) {
  const sf = sourceFile[file];
  const js = stripTypeScriptTypes(readFileSync(join(SRC, file), 'utf8'));
  const messages = linter.verify(js, eslintConfig, { filename: file.replace(/\.ts$/, '.js') });
  const fatal = messages.find((m) => m.fatal);
  if (fatal) throw new Error(`ESLint não leu ${file}: ${fatal.message}`);
  const units = countUnits.filter((u) => u.file === file && u.kind !== 'módulo');
  // Para uma função que é valor de propriedade (`exec: () => null`), o ESLint aponta para o nome
  // da propriedade, que fica antes da função; a busca começa então no nome.
  const startOf = (u) => {
    const p = u.node.parent;
    const holder = u.kind === 'função' && (ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p)) && p.initializer === u.node;
    return (holder ? p : u.node).getStart(sf);
  };
  const matched = new Map();
  for (const m of messages.filter((x) => x.ruleId === 'complexity')) {
    const pos = sf.getPositionOfLineAndCharacter(m.line - 1, m.column - 1);
    const isField = m.message.startsWith('Class field initializer');
    const candidates = units.filter((u) => (u.kind === 'campo') === isField && startOf(u) <= pos && pos < u.node.end);
    candidates.sort((a, b) => (a.node.end - startOf(a)) - (b.node.end - startOf(b)));
    const unit = candidates[0];
    if (!unit) throw new Error(`mensagem do ESLint sem função correspondente em ${file}:${m.line}: ${m.message}`);
    if (matched.has(unit)) throw new Error(`duas mensagens do ESLint para a mesma função em ${file}:${m.line}`);
    matched.set(unit, Number(m.message.match(/complexity of (\d+)/)[1]));
  }
  for (const u of units) {
    const calc = 1 + sum(u.counts, KINDS);
    const real = matched.get(u);
    comparison.push({ arquivo: file, linha: lineOf(u.node), nome: u.named, tipo: u.kind, calculada: calc, eslint: real ?? null });
    const entry = named.get(u.named);
    entry.eslintReal += (real ?? 0) - 1;
    entry.eslintPartes++;
  }
}
const divergences = comparison.filter((c) => c.calculada !== c.eslint);

// ---------------------------------------------------------------------------
// 5. LCOM
// ---------------------------------------------------------------------------
/** Declaração de origem do símbolo de um nome (seguindo importações). */
function declarationOf(node) {
  let sym = checker.getSymbolAtLocation(node);
  if (!sym) return null;
  if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
  return sym.declarations?.[0] ?? null;
}
function declarationsOf(node) {
  let sym = checker.getSymbolAtLocation(node);
  if (!sym) return [];
  if (sym.flags & ts.SymbolFlags.Alias) sym = checker.getAliasedSymbol(sym);
  return sym.declarations ?? [];
}
const isGetterSetterName = (name) => /^(get|set)[A-Z]/.test(name);

function attributesUsed(fn, attributeDecls) {
  const used = new Set();
  const visit = (n) => {
    if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
      const decl = declarationOf(n);
      if (decl && attributeDecls.has(decl)) used.add(attributeDecls.get(decl));
    }
    ts.forEachChild(n, visit);
  };
  visit(fn);
  return used;
}

function lcomOf(methods, attributeDecls) {
  const sets = methods.map((m) => ({ nome: m.nome, atributos: attributesUsed(m.node, attributeDecls) }));
  const pairs = [];
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const common = [...sets[i].atributos].filter((a) => sets[j].atributos.has(a));
      pairs.push({ f1: sets[i].nome, f2: sets[j].nome, comuns: common, disjuntos: common.length === 0 });
    }
  }
  return { sets, pairs, lcom: pairs.filter((p) => p.disjuntos).length };
}

const lcomRows = [];
const lcomPairs = [];
for (const [file, cls] of Object.entries(CLASS_UNITS)) {
  const decl = classDecl(file);
  const attributeDecls = new Map();
  for (const m of decl.members) {
    if (ts.isPropertyDeclaration(m) && !(m.initializer && isFunctionLike(m.initializer))) {
      attributeDecls.set(m, nameText(m.name));
    }
    if (ts.isConstructorDeclaration(m)) {
      for (const p of m.parameters) {
        if (ts.getModifiers(p)?.length) attributeDecls.set(p, nameText(p.name));
      }
    }
  }
  const methods = [];
  const excluded = [];
  for (const m of decl.members) {
    if ((ts.isMethodDeclaration(m) || ts.isConstructorDeclaration(m)) && !m.body) continue; // sobrecarga
    const isMethod = ts.isMethodDeclaration(m) || (ts.isPropertyDeclaration(m) && m.initializer && isFunctionLike(m.initializer));
    const name = m.name ? memberName(m) : '';
    if (ts.isConstructorDeclaration(m)) excluded.push('constructor (construtor)');
    else if (ts.isGetAccessorDeclaration(m) || ts.isSetAccessorDeclaration(m)) excluded.push(`${ts.isGetAccessorDeclaration(m) ? 'get' : 'set'} ${name} (acessor)`);
    else if (isMethod && isGetterSetterName(name)) excluded.push(`${name} (setter/getter pelo nome)`);
    else if (isMethod) methods.push({ nome: name, node: m });
  }
  const r = lcomOf(methods, attributeDecls);
  lcomRows.push({
    unidade: cls,
    arquivo: file,
    tipo: 'classe',
    metodos: methods.length,
    atributos: attributeDecls.size,
    pares: r.pairs.length,
    lcom: r.lcom,
    excluidos: excluded,
    conjuntos: r.sets,
  });
  for (const p of r.pairs) lcomPairs.push({ unidade: cls, ...p });
}

for (const file of MODULE_UNITS) {
  const sf = sourceFile[file];
  // Módulo: "métodos" são as funções de nível superior; "atributos" são as variáveis de nível
  // superior que não guardam uma função literal (o estado do módulo).
  const attributeDecls = new Map();
  const methods = [];
  const addFunction = (nome, node) => methods.push({ nome, node });
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.body) addFunction(nameText(st.name), st);
    if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) {
        if (d.initializer && isFunctionLike(d.initializer)) addFunction(nameText(d.name), d.initializer);
        else attributeDecls.set(d, nameText(d.name));
      }
    }
    if (ts.isExpressionStatement(st)) {
      let e = st.expression;
      while (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.EqualsToken) {
        if (isFunctionLike(e.right)) addFunction(e.left.getText(), e.right);
        e = e.right;
      }
    }
  }
  const r = lcomOf(methods, attributeDecls);
  lcomRows.push({
    unidade: file,
    arquivo: file,
    tipo: 'módulo',
    metodos: methods.length,
    atributos: attributeDecls.size,
    pares: r.pairs.length,
    lcom: r.lcom,
    excluidos: [],
    conjuntos: r.sets,
  });
  for (const p of r.pairs) lcomPairs.push({ unidade: file, ...p });
}

// ---------------------------------------------------------------------------
// 6. CBO
// ---------------------------------------------------------------------------
const TYPE_DECL = (n) => ts.isClassDeclaration(n) || ts.isInterfaceDeclaration(n)
  || ts.isTypeAliasDeclaration(n) || ts.isEnumDeclaration(n);
function qualifiedName(decl) {
  const parts = [nameText(decl.name)];
  for (let p = decl.parent; p; p = p.parent) {
    if (ts.isModuleDeclaration(p)) parts.unshift(nameText(p.name));
  }
  return parts.join('.');
}
const fileLabel = (sf) => fileOf(sf);

/**
 * A que classe, interface, tipo ou módulo uma declaração pertence, para fins de CBO; null quando
 * ela é local (parâmetro, variável local, parâmetro de tipo) ou não é uma classe (função global).
 */
function dependencyOf(decl) {
  const dep = rawDependencyOf(decl);
  if (!dep || dep.origem === 'projeto') return dep;
  // Biblioteca padrão: o TypeScript separa a classe do seu "construtor" (Object / ObjectConstructor,
  // Promise / PromiseConstructor) e chama Function de CallableFunction; no JavaScript cada par é uma
  // classe só. RegExpExecArray (o resultado de `regex.exec()`) é, em tempo de execução, um Array.
  const nome = dep.nome.replace(/Constructor$/, '').replace(/^(Callable|Newable)Function$/, 'Function')
    .replace(/^RegExpExecArray$/, 'Array');
  return { ...dep, nome };
}

function rawDependencyOf(decl) {
  const sf = decl.getSourceFile();
  const origin = isSrc(sf) ? 'projeto' : 'biblioteca';
  // Tipos utilitários da biblioteca (Exclude, Record, Partial...) são operações sobre tipos, não
  // classes: não existem em tempo de execução.
  if (!isSrc(sf) && ts.isTypeAliasDeclaration(decl)) return null;
  if (ts.isTypeParameterDeclaration(decl) || ts.isParameter(decl) || ts.isBindingElement(decl)) return null;
  if (ts.isModuleDeclaration(decl) || ts.isSourceFile(decl)) return null;
  if (TYPE_DECL(decl)) return { nome: qualifiedName(decl), origem: origin };
  // Membro de um objeto literal de nível superior (ex.: `other.carriageReturn` em rules.ts).
  for (let p = decl.parent; p; p = p.parent) {
    if (TYPE_DECL(p)) return { nome: qualifiedName(p), origem: origin };
    if (isFunctionLike(p)) break;
    if (isTopLevelVariable(p)) return isSrc(sf) ? { nome: fileLabel(sf), origem: origin } : null;
  }
  if (isTopLevelVariable(decl) || (ts.isFunctionDeclaration(decl) && ts.isSourceFile(decl.parent))) {
    if (isSrc(sf)) return { nome: fileLabel(sf), origem: origin };
    // Variável global da biblioteca (console, Math, Object...): conta o tipo declarado dela.
    if (ts.isVariableDeclaration(decl) && decl.type && ts.isTypeReferenceNode(decl.type)) {
      return { nome: decl.type.typeName.getText().replace(/Constructor$/, ''), origem: origin };
    }
    return null;
  }
  return null;
}

function isInTypePosition(node) {
  for (let p = node.parent; p; p = p.parent) {
    if (ts.isTypeNode(p) && !ts.isExpressionWithTypeArguments(p)) return true;
    if (ts.isExpression(p) || ts.isStatement(p) || ts.isClassElement(p) || ts.isSourceFile(p)) return false;
  }
  return false;
}
function reasonOf(node) {
  for (let p = node.parent; p && !ts.isClassElement(p) && !ts.isStatement(p); p = p.parent) {
    if (ts.isHeritageClause(p)) return 'herança';
  }
  if (isInTypePosition(node)) return 'tipo declarado';
  const p = node.parent;
  const callee = ts.isPropertyAccessExpression(p) && p.name === node ? p : node;
  if (ts.isNewExpression(callee.parent) && callee.parent.expression === callee) return 'cria objeto (new)';
  if (ts.isCallExpression(callee.parent) && callee.parent.expression === callee) return 'chama método/função';
  return 'acessa atributo/valor';
}

const cboRows = [];
const cboDeps = [];
for (const unit of [...Object.entries(CLASS_UNITS).map(([f, c]) => ({ file: f, name: c, tipo: 'classe' })),
  ...MODULE_UNITS.map((f) => ({ file: f, name: f, tipo: 'módulo' }))]) {
  const scope = unit.tipo === 'classe' ? classDecl(unit.file) : sourceFile[unit.file];
  const deps = new Map();
  const visit = (n) => {
    if (ts.isImportDeclaration(n) || (ts.isExportDeclaration(n))) return;
    if (ts.isIdentifier(n) || ts.isPrivateIdentifier(n)) {
      // Uma propriedade lida numa união de tipos (`token.type`, com token: MarkedToken) tem uma
      // declaração em cada tipo da união. Ela não aponta para nenhum deles em particular; a
      // dependência real é a própria união, contada onde o tipo é declarado. Esses casos ficam de fora.
      const found = [...new Map(declarationsOf(n).map((d) => dependencyOf(d)).filter(Boolean)
        .map((d) => [d.nome, d])).values()];
      const dep = found.length === 1 ? found[0] : null;
      const self = dep && (dep.nome === unit.name || dep.nome === unit.file);
      if (dep && !self && !deps.has(dep.nome)) {
        deps.set(dep.nome, { ...dep, motivo: reasonOf(n), linha: lineOf(n), exemplo: n.parent.getText().slice(0, 60) });
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(scope);
  const list = [...deps.entries()].sort(([a], [b]) => a.localeCompare(b));
  const proj = list.filter(([, d]) => d.origem === 'projeto').length;
  cboRows.push({ unidade: unit.name, arquivo: unit.file, tipo: unit.tipo, cbo: list.length, projeto: proj, biblioteca: list.length - proj });
  for (const [nome, d] of list) cboDeps.push({ unidade: unit.name, dependencia: nome, ...d });
}

// ---------------------------------------------------------------------------
// 7. Tabelas, gráficos e resumo
// ---------------------------------------------------------------------------
mkdirSync(OUT, { recursive: true });
const tsv = (header, rows) => [header.join('\t'), ...rows.map((r) => r.join('\t'))].join('\n') + '\n';
const clean = (s) => String(s).replace(/\s+/g, ' ');

const functions = [...named.values()].filter((e) => e.tipo === 'função');
for (const f of functions) {
  f.ccLivro = 1 + sum(f.counts, BOOK);
  f.ccEstendida = f.ccLivro + sum(f.counts, OPERATORS);
  f.ccEslintCalc = f.ccEstendida + sum(f.counts, ESLINT_ONLY);
  f.ccEslintReal = 1 + f.eslintReal;
}
functions.sort((a, b) => b.ccLivro - a.ccLivro || b.ccEstendida - a.ccEstendida || a.nome.localeCompare(b.nome));
const ranking = functions.slice(0, 15);

writeFileSync(join(OUT, 'cc-funcoes.tsv'), tsv(
  ['funcao', 'unidade', 'arquivo', 'linha', 'cc_livro', 'cc_estendida', 'cc_eslint_calculada', 'cc_eslint_real', 'funcoes_anonimas_incluidas', ...KINDS],
  functions.map((f) => [f.nome, f.unidade, f.arquivo, f.linha, f.ccLivro, f.ccEstendida, f.ccEslintCalc, f.ccEslintReal, f.anonimas, ...KINDS.map((k) => f.counts[k])]),
));
writeFileSync(join(OUT, 'cc-comparacao-eslint.tsv'), tsv(
  ['arquivo', 'linha', 'funcao_ou_campo', 'tipo', 'cc_calculada_no_criterio_do_eslint', 'cc_eslint'],
  comparison.map((c) => [c.arquivo, c.linha, c.nome, c.tipo, c.calculada, c.eslint ?? 'sem mensagem']),
));
writeFileSync(join(OUT, 'lcom.tsv'), tsv(
  ['unidade', 'tipo', 'arquivo', 'metodos_considerados', 'atributos', 'pares', 'lcom', 'excluidos'],
  lcomRows.map((r) => [r.unidade, r.tipo, r.arquivo, r.metodos, r.atributos, r.pares, r.lcom, r.excluidos.join('; ') || '-']),
));
writeFileSync(join(OUT, 'lcom-atributos-por-metodo.tsv'), tsv(
  ['unidade', 'metodo', 'atributos_acessados'],
  lcomRows.flatMap((r) => r.conjuntos.map((s) => [r.unidade, s.nome, [...s.atributos].sort().join(', ') || '(nenhum)'])),
));
writeFileSync(join(OUT, 'lcom-pares.tsv'), tsv(
  ['unidade', 'metodo1', 'metodo2', 'atributos_em_comum', 'disjuntos (conta no LCOM)'],
  lcomPairs.map((p) => [p.unidade, p.f1, p.f2, p.comuns.sort().join(', ') || '-', p.disjuntos ? 'sim' : 'não']),
));
writeFileSync(join(OUT, 'cbo.tsv'), tsv(
  ['unidade', 'tipo', 'arquivo', 'cbo', 'do_projeto', 'da_biblioteca'],
  cboRows.map((r) => [r.unidade, r.tipo, r.arquivo, r.cbo, r.projeto, r.biblioteca]),
));
writeFileSync(join(OUT, 'cbo-dependencias.tsv'), tsv(
  ['unidade', 'depende_de', 'origem', 'primeiro_motivo', 'linha', 'trecho'],
  cboDeps.map((d) => [d.unidade, d.dependencia, d.origem, d.motivo, d.linha, clean(d.exemplo)]),
));

// Gráficos (SVG simples, sem dependências).
const esc = (s) => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
function barChart({ title, rows, max, legend, width = 820 }) {
  const rowH = 26;
  const left = 230;
  const plotW = width - left - 170; // espaço à direita para o rótulo com o valor
  const top = 58;
  const h = top + rows.length * rowH + 30;
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}" font-family="Segoe UI, Arial, sans-serif" font-size="13">`,
    '<rect width="100%" height="100%" fill="#ffffff"/>',
    `<text x="16" y="26" font-size="17" font-weight="600" fill="#1e2a4a">${esc(title)}</text>`];
  legend.forEach((l, i) => {
    parts.push(`<rect x="${16 + i * 190}" y="38" width="12" height="12" fill="${l.color}"/>`,
      `<text x="${32 + i * 190}" y="49" fill="#333">${esc(l.label)}</text>`);
  });
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    parts.push(`<text x="${left - 8}" y="${y + 17}" text-anchor="end" fill="#1e2a4a" font-family="Consolas, monospace" font-size="12">${esc(r.label)}</text>`);
    let x = left;
    for (const seg of r.segments) {
      const w = max ? (seg.value / max) * plotW : 0;
      if (w > 0) parts.push(`<rect x="${x.toFixed(1)}" y="${y + 4}" width="${w.toFixed(1)}" height="18" fill="${seg.color}"/>`);
      x += w;
    }
    parts.push(`<text x="${(x + 6).toFixed(1)}" y="${y + 17}" fill="#333">${esc(r.text)}</text>`);
  });
  parts.push('</svg>');
  return parts.join('\n') + '\n';
}
const BLUE = '#257de0';
const ORANGE = '#f47230';
const lcomSorted = [...lcomRows].sort((a, b) => b.lcom - a.lcom || a.unidade.localeCompare(b.unidade));
writeFileSync(join(OUT, 'lcom.svg'), barChart({
  title: 'LCOM (LCOM1) por classe/módulo: pares de métodos sem atributo em comum',
  rows: lcomSorted.map((r) => ({ label: r.unidade, text: `${r.lcom} de ${r.pares} ${r.pares === 1 ? 'par' : 'pares'}`, segments: [{ value: r.lcom, color: BLUE }] })),
  max: Math.max(...lcomRows.map((r) => r.lcom)),
  legend: [{ color: BLUE, label: 'LCOM (quanto maior, menos coesa)' }],
}));
const cboSorted = [...cboRows].sort((a, b) => b.cbo - a.cbo || a.unidade.localeCompare(b.unidade));
writeFileSync(join(OUT, 'cbo.svg'), barChart({
  title: 'CBO por classe/módulo: classes e tipos dos quais a unidade depende',
  rows: cboSorted.map((r) => ({
    label: r.unidade,
    text: `${r.cbo} (${r.projeto} + ${r.biblioteca})`,
    segments: [{ value: r.projeto, color: BLUE }, { value: r.biblioteca, color: ORANGE }],
  })),
  max: Math.max(...cboRows.map((r) => r.cbo)),
  legend: [{ color: BLUE, label: 'do próprio marked' }, { color: ORANGE, label: 'da biblioteca padrão' }],
}));
writeFileSync(join(OUT, 'cc-ranking.svg'), barChart({
  title: 'As 15 funções/métodos com maior complexidade ciclomática (CC)',
  rows: ranking.map((f) => ({
    label: f.nome,
    text: `${f.ccLivro} (estendida ${f.ccEstendida})`,
    segments: [{ value: f.ccLivro, color: BLUE }, { value: f.ccEstendida - f.ccLivro, color: ORANGE }],
  })),
  max: Math.max(...ranking.map((f) => f.ccEstendida)),
  legend: [{ color: BLUE, label: 'CC do livro (comandos)' }, { color: ORANGE, label: '+ operadores ?: && || ?? catch' }],
  width: 900,
}));

// Tabelas em Markdown, para colar no relatório.
const md = [];
const mdTable = (header, rows) => [`| ${header.join(' | ')} |`, `| ${header.map(() => '---').join(' | ')} |`,
  ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');
md.push('## LCOM\n', mdTable(['Unidade', 'Tipo', 'Métodos', 'Atributos', 'Pares', 'LCOM'],
  lcomSorted.map((r) => [`\`${r.unidade}\``, r.tipo, r.metodos, r.atributos, r.pares, `**${r.lcom}**`])));
md.push('\n## CBO\n', mdTable(['Unidade', 'Tipo', 'CBO', 'Do marked', 'Da biblioteca'],
  cboSorted.map((r) => [`\`${r.unidade}\``, r.tipo, `**${r.cbo}**`, r.projeto, r.biblioteca])));
md.push('\n## Ranking de CC\n', mdTable(['#', 'Função/método', 'Arquivo:linha', 'CC (livro)', 'CC (estendida)', 'CC (ESLint)'],
  ranking.map((f, i) => [i + 1, `\`${f.nome}\``, `\`src/${f.arquivo}:${f.linha}\``, `**${f.ccLivro}**`, f.ccEstendida, f.ccEslintReal])));
writeFileSync(join(OUT, 'tabelas.md'), md.join('\n') + '\n');

const ccValues = functions.map((f) => f.ccLivro).sort((a, b) => a - b);
const median = (v) => (v.length % 2 ? v[(v.length - 1) / 2] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2);
// O que identifica a versão medida é o código de src/ ser igual ao do commit 73d5116d (v18.2.1).
// O commit atual (HEAD) não é gravado: ele muda a cada commit do grupo e tornaria a saída diferente
// a cada execução, sem que nada medido tivesse mudado.
let srcIgualA73d5116d;
try {
  execFileSync('git', ['diff', '--quiet', '73d5116d', '--', 'src', 'tsconfig.json'], { cwd: ROOT });
  srcIgualA73d5116d = true;
} catch {
  srcIgualA73d5116d = false;
}
const summary = {
  versaoMedida: '73d5116d (v18.2.1)',
  srcIgualA73d5116d,
  versaoMarked: JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version,
  node: process.version,
  typescript: ts.version,
  eslint: require('eslint/package.json').version,
  comando: 'node raio-x/scripts/etapa4-metricas.mjs',
  unidades: { classes: Object.values(CLASS_UNITS), modulos: MODULE_UNITS, soTipos: TYPE_ONLY },
  lcom: lcomRows.map(({ conjuntos, ...r }) => r),
  cbo: cboRows,
  cc: {
    funcoes: functions.length,
    mediana: median(ccValues),
    media: Number((ccValues.reduce((s, v) => s + v, 0) / ccValues.length).toFixed(2)),
    maximo: ccValues.at(-1),
    acimaDe10: functions.filter((f) => f.ccLivro > 10).map((f) => `${f.nome} (${f.ccLivro})`),
    acimaDe10Estendida: functions.filter((f) => f.ccEstendida > 10).length,
    ranking: ranking.map((f) => ({ nome: f.nome, local: `src/${f.arquivo}:${f.linha}`, livro: f.ccLivro, estendida: f.ccEstendida, eslint: f.ccEslintReal })),
  },
  comparacaoEslint: {
    unidadesComparadas: comparison.length,
    divergencias: divergences,
    somasPorFuncaoIguais: functions.every((f) => f.ccEslintCalc === f.ccEslintReal),
  },
};
writeFileSync(join(OUT, 'resumo.json'), JSON.stringify(summary, null, 2) + '\n');

console.log(`LCOM: ${lcomSorted.map((r) => `${r.unidade}=${r.lcom}/${r.pares}`).join(', ')}`);
console.log(`CBO: ${cboSorted.map((r) => `${r.unidade}=${r.cbo}`).join(', ')}`);
console.log(`CC: ${functions.length} funções, mediana ${summary.cc.mediana}, máximo ${summary.cc.maximo}; acima de 10: ${summary.cc.acimaDe10.length}`);
console.log(`ESLint: ${comparison.length} unidades comparadas, ${divergences.length} divergências`);
console.log(`Arquivos em ${slash(OUT)}`);
