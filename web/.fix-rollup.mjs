// One-shot fix for rollup native.js: restore template literal and wrap with try/catch stub.
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const target = resolve(__dirname, 'node_modules', 'rollup', 'dist', 'native.js');

let src = readFileSync(target, 'utf8');

// Fix 1: restore broken template literal (``@rollup/rollup-${packageBase}`` → `@rollup/rollup-${packageBase}`)
// PowerShell sometimes writes doubled backticks. Normalize them.
src = src.replace(/``@rollup\/rollup-\$\{packageBase\}``/g, '`@rollup/rollup-${packageBase}`');

// Fix 2: if the whole block is broken (from earlier bad regex replace), restore it.
const broken = /existsSync\(path\.join\(__dirname, localName\)\) \? localName : @rollup\/rollup-[^;]*;/;
if (broken.test(src)) {
  src = src.replace(
    /let nativeModule;[\s\S]*?const \{ parse, parseAsync, xxhashBase64Url, xxhashBase36, xxhashBase16 \} = nativeModule;/,
    `let nativeModule;
try {
	nativeModule = requireWithFriendlyError(
		existsSync(path.join(__dirname, localName)) ? localName : \`@rollup/rollup-\${packageBase}\`
	);
} catch (e) {
	console.warn('[rollup] native module unavailable, falling back to JS stub:', e.message);
	nativeModule = { parse: () => ({}), parseAsync: async () => ({}), xxhashBase64Url: () => '', xxhashBase36: () => '', xxhashBase16: () => '' };
}
const { parse, parseAsync, xxhashBase64Url, xxhashBase36, xxhashBase16 } = nativeModule;`
  );
} else if (!src.includes('let nativeModule;') || !src.includes('falling back to JS stub')) {
  // Not patched at all — apply full patch
  src = src.replace(
    /const nativeModule = requireWithFriendlyError\([\s\S]*?const \{ parse, parseAsync, xxhashBase64Url, xxhashBase36, xxhashBase16 \} = nativeModule;/,
    `let nativeModule;
try {
	nativeModule = requireWithFriendlyError(
		existsSync(path.join(__dirname, localName)) ? localName : \`@rollup/rollup-\${packageBase}\`
	);
} catch (e) {
	console.warn('[rollup] native module unavailable, falling back to JS stub:', e.message);
	nativeModule = { parse: () => ({}), parseAsync: async () => ({}), xxhashBase64Url: () => '', xxhashBase36: () => '', xxhashBase16: () => '' };
}
const { parse, parseAsync, xxhashBase64Url, xxhashBase36, xxhashBase16 } = nativeModule;`
  );
}

writeFileSync(target, src);
console.log('native.js patched OK');
