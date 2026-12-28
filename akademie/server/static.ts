// Static analysis of the student's test files via the TypeScript compiler API (AK-CRIT-05).
import ts from 'typescript';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

export type TestInfo = { title: string; line: number; expects: number };
export type FileFacts = {
  file: string;
  calls: Record<string, number>;
  cssLocators: string[];
  tests: TestInfo[];
  describes: number;
  beforeEach: number;
  exportedClasses: string[];
  imports: string[];
  usesRequest: boolean;
  usesStorageState: boolean;
  downloadEvents: number;
  awaitLines: number;
  commentedAwaitLines: number;
  syntaxErrors: number;
};

const TEST_NAMES = new Set(['test', 'it']);

function calleeName(expr: ts.Expression): string | null {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text;
  return null;
}

/** Root identifier of a call chain, e.g. test.describe.only → test. */
function rootName(expr: ts.Expression): string | null {
  let e = expr;
  while (ts.isPropertyAccessExpression(e) || ts.isCallExpression(e)) e = ts.isCallExpression(e) ? e.expression : e.expression;
  return ts.isIdentifier(e) ? e.text : null;
}

function countExpects(node: ts.Node): number {
  let n = 0;
  const visit = (x: ts.Node) => {
    if (ts.isCallExpression(x) && rootName(x.expression) === 'expect') {
      // expect(...).toX() → count the outer call once: count calls whose callee is a property access on expect(...)
      if (ts.isPropertyAccessExpression(x.expression) && ts.isCallExpression(x.expression.expression)) n++;
      else if (ts.isPropertyAccessExpression(x.expression) && ts.isPropertyAccessExpression(x.expression.expression) && x.expression.expression.name.text === 'not') n++;
    }
    ts.forEachChild(x, visit);
  };
  visit(node);
  return n;
}

function literalTitle(arg: ts.Expression | undefined, sf: ts.SourceFile): string {
  if (!arg) return '';
  if (ts.isStringLiteralLike(arg)) return arg.text;
  return arg.getText(sf);
}

export function analyzeSource(file: string, text: string): FileFacts {
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const facts: FileFacts = {
    file, calls: {}, cssLocators: [], tests: [], describes: 0, beforeEach: 0, exportedClasses: [], imports: [],
    usesRequest: false, usesStorageState: false, downloadEvents: 0, awaitLines: 0, commentedAwaitLines: 0,
    syntaxErrors: (sf as any).parseDiagnostics?.length ?? 0,
  };
  const lines = text.split('\n');
  const awaitLineSet = new Set<number>();

  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) facts.imports.push(node.moduleSpecifier.text);
    if (ts.isClassDeclaration(node) && node.name && node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      facts.exportedClasses.push(node.name.text);
    }
    if (ts.isIdentifier(node) && node.text === 'storageState') facts.usesStorageState = true;
    if (ts.isAwaitExpression(node)) awaitLineSet.add(sf.getLineAndCharacterOfPosition(node.getStart(sf)).line);
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'request' && ts.isIdentifier(node.expression) && node.expression.text === 'page') facts.usesRequest = true;

    if (ts.isCallExpression(node)) {
      const name = calleeName(node.expression);
      if (name) facts.calls[name] = (facts.calls[name] ?? 0) + 1;
      const root = rootName(node.expression);

      if (name === 'locator' && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0])) {
        facts.cssLocators.push(node.arguments[0].text);
      }
      if (name === 'waitForEvent' && node.arguments[0] && ts.isStringLiteralLike(node.arguments[0]) && node.arguments[0].text === 'download') {
        facts.downloadEvents++;
      }
      if (name === 'newContext' && root === 'request') facts.usesRequest = true;

      if (root && TEST_NAMES.has(root)) {
        const member = ts.isPropertyAccessExpression(node.expression) ? node.expression.name.text : null;
        if (member === 'describe' || (ts.isPropertyAccessExpression(node.expression) && ts.isPropertyAccessExpression(node.expression.expression) && node.expression.expression.name.text === 'describe')) {
          facts.describes++;
        } else if (member === 'beforeEach') {
          facts.beforeEach++;
        } else if (member === null || member === 'only' || member === 'fixme' || member === 'fail' || member === 'slow') {
          const fn = node.arguments.find((a) => ts.isArrowFunction(a) || ts.isFunctionExpression(a)) as ts.ArrowFunction | undefined;
          if (fn && node.arguments.length >= 2) {
            const param = fn.parameters[0];
            if (param && ts.isObjectBindingPattern(param.name) && param.name.elements.some((e) => e.name.getText(sf) === 'request')) {
              facts.usesRequest = true;
            }
            facts.tests.push({
              title: literalTitle(node.arguments[0], sf),
              line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1,
              expects: countExpects(fn.body),
            });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  for (const l of awaitLineSet) {
    facts.awaitLines++;
    const sameLine = /\/\/|\/\*/.test(lines[l].slice(lines[l].indexOf('await')));
    const prev = (lines[l - 1] ?? '').trim();
    if (sameLine || prev.startsWith('//') || prev.endsWith('*/')) facts.commentedAwaitLines++;
  }
  return facts;
}

function listTsFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === 'node_modules' || name.endsWith('-snapshots') ? [] : listTsFiles(p);
    return p.endsWith('.ts') ? [p] : [];
  });
}

export function analyzeDir(testsDir: string, sub: string): FileFacts[] {
  return listTsFiles(join(testsDir, sub)).map((f) => analyzeSource(relative(testsDir, f), readFileSync(f, 'utf8')));
}

export const XPATH_OR_CSS = (selector: string) => !/^(internal:|role=|text=|data-testid=)/.test(selector);
