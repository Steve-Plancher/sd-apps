// Builds OLD or NEW exactly as its own vite.config.ts does, except that the app talks to
// whatever address served it. That address is scripts/compare/server.mjs, which has only
// made-up data. Nothing here is part of a normal build.
import { defineConfig, loadConfigFromFile, mergeConfig } from 'vite'

export default defineConfig(async (env) => {
  const own = await loadConfigFromFile(env, undefined, process.cwd())
  if (!own) throw new Error('Run this from a worktree with a vite.config.ts')
  return mergeConfig(own.config, defineConfig({
    // An empty folder: no .env file of any kind is read.
    envDir: 'node_modules/.tmp/no-env',
    define: {
      'import.meta.env.VITE_SUPABASE_URL': 'location.origin',
      'import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY': '"made-up"',
      'import.meta.env.VITE_BODY_API_URL': '(location.origin + "/body/v1")',
      'import.meta.env.VITE_BODY_AI_URL': '""',
    },
  }))
})
