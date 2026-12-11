import { readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as tsNs from 'typescript';

const ts: typeof tsNs = (tsNs as unknown as { default?: typeof tsNs }).default ?? tsNs;

/** Names that exist only in Node, the DOM or the network stack, or that break determinism. */
const BANNED_GLOBALS = new Set([
  'process', 'Buffer', 'require', 'module', '__dirname', '__filename', 'global', 'globalThis',
  'window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'indexedDB',
  'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'SharedWorker', 'navigator',
  'crypto', 'performance', 'setTimeout', 'setInterval', 'setImmediate', 'queueMicrotask',
  'Request', 'Response', 'Headers', 'URL', 'URLSearchParams', 'TextEncoder', 'TextDecoder',
  'Blob', 'File', 'FormData', 'BroadcastChannel', 'MessageChannel', 'HTMLElement', 'Element', 'Image',
]);
const NODE_BUILTINS = new Set(builtinModules.map((m) => m.replace(/^node:/, '').split('/')[0]!));

function isNodeBuiltin(spec: string): boolean {
  return spec.startsWith('node:') || NODE_BUILTINS.has(spec.split('/')[0]!);
}

/** Every violation of core purity found in one source file. */
export function findViolations(source: string, fileName = 'x.ts'): string[] {
  const out: string[] = [];
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TS);
  const checkSpecifier = (spec: string, why: string) => {
    if (isNodeBuiltin(spec)) out.push(`${why} Node built-in "${spec}"`);
    else if (!spec.startsWith('.')) out.push(`${why} non-relative module "${spec}" (core has no dependencies)`);
  };
  const visit = (node: ts.Node): void => {
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      checkSpecifier(node.moduleSpecifier.text, 'imports');
    }
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0];
      if (arg && ts.isStringLiteral(arg)) checkSpecifier(arg.text, 'dynamically imports');
      else out.push('dynamic import with a computed specifier');
    }
    if (ts.isIdentifier(node) && BANNED_GLOBALS.has(node.text)) {
      const p = node.parent;
      const isMemberName = (ts.isPropertyAccessExpression(p) && p.name === node) || (ts.isPropertyAssignment(p) && p.name === node);
      const isDeclaration =
        (ts.isVariableDeclaration(p) || ts.isParameter(p) || ts.isFunctionDeclaration(p) || ts.isPropertySignature(p) || ts.isMethodDeclaration(p)) &&
        p.name === node;
      if (!isMemberName && !isDeclaration) out.push(`uses global "${node.text}"`);
    }
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Math' && node.name.text === 'random') {
      out.push('uses Math.random (core is seeded)');
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

const srcDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');

describe('core purity', () => {
  it('catches a Node import, a DOM global, a network API and Math.random in planted code', () => {
    expect(findViolations(`import { readFileSync } from 'node:fs';`)).toHaveLength(1);
    expect(findViolations(`import fs from 'fs';`)).toHaveLength(1);
    expect(findViolations(`import { z } from 'zod';`)).toHaveLength(1);
    expect(findViolations(`export const w = window.innerWidth;`)).toHaveLength(1);
    expect(findViolations(`export const t = document.title;`)).toHaveLength(1);
    expect(findViolations(`export async function f() { return fetch('x'); }`)).toHaveLength(1);
    expect(findViolations(`export const s = new WebSocket('ws://x');`)).toHaveLength(1);
    expect(findViolations(`export const p = process.env.HOME;`)).toHaveLength(1);
    expect(findViolations(`export const r = Math.random();`)).toHaveLength(1);
    expect(findViolations(`const m = await import('node:os');`)).toHaveLength(1);
  });

  it('does not flag harmless code, comments, strings or member names', () => {
    expect(findViolations(`import { a } from './a.ts'; // window fetch process\nexport const s = 'document';\nexport const o = { fetch: 1 }.fetch;`)).toEqual([]);
  });

  it('packages/core/src has no violation in any file', () => {
    const files = readdirSync(srcDir).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(5);
    const all = files.flatMap((f) => findViolations(readFileSync(join(srcDir, f), 'utf8'), f).map((v) => `${f}: ${v}`));
    expect(all).toEqual([]);
  });
});
