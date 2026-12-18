// Run with: npm run test:body
// Bundles and runs every scripts/body/check-*.ts. Each file throws or exits non-zero on failure.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { readdirSync } from 'node:fs'

let failed = 0
for (const file of readdirSync('scripts/body').filter((f) => /^check-.*\.ts$/.test(f))) {
  const outfile = `node_modules/.tmp/body/${file.replace('.ts', '.mjs')}`
  await build({ entryPoints: [`scripts/body/${file}`], bundle: true, platform: 'node', format: 'esm', alias: { '@': './src' },
    jsx: 'automatic', outfile, logLevel: 'error',
    external: ['@electric-sql/pglite'],
    banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" } })
  console.log(`\n# ${file}`)
  if (spawnSync('node', [outfile], { stdio: 'inherit' }).status !== 0) failed++
}
console.log(failed ? `\n${failed} FILES FAILED` : '\nAll Body checks passed')
process.exit(failed ? 1 : 0)
