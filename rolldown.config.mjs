// Bundles the server into one file for the Vercel function (api/index.mjs).
export default { input: 'server/vercel.ts', platform: 'node', external: [/^node:/, 'vite'], output: { file: 'api/index.mjs', format: 'esm', inlineDynamicImports: true } };
