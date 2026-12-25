// Unit / sync tests: bundles tests/*.test.ts with esbuild (comes with Vite) and runs them with node --test.
// src/shared/idb.ts is swapped for an in-memory version (tests/fakeIdb.ts); chrome.* and Drive are faked in tests/fakes.ts.
import { build } from 'esbuild'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = fileURLToPath(new URL('../tests', import.meta.url))
const out = mkdtempSync(join(tmpdir(), 'markread-test-'))
try {
  await build({
    entryPoints: readdirSync(dir).filter((f) => f.endsWith('.test.ts')).map((f) => join(dir, f)),
    outdir: out, outExtension: { '.js': '.mjs' }, bundle: true, format: 'esm', platform: 'node', logLevel: 'error',
    plugins: [{ name: 'fake-idb', setup: (b) => b.onResolve({ filter: /\/idb$/ }, () => ({ path: join(dir, 'fakeIdb.ts') })) }],
  })
  const files = readdirSync(out).filter((f) => f.endsWith('.test.mjs')).map((f) => join(out, f))
  process.exitCode = spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...files], { stdio: 'inherit' }).status ?? 1
} finally {
  rmSync(out, { recursive: true, force: true })
}
