import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
const paths = [process.cwd(), ...(process.env.NODE_PATH ? [resolve(process.env.NODE_PATH, '..')] : [])]
const req = createRequire(import.meta.url)
const { build } = req(req.resolve('esbuild', { paths }))
await build({
  entryPoints: ['src/main.jsx'],
  outfile: 'dist/editor.js',
  bundle: true,
  jsx: 'automatic',
  minify: true,
  legalComments: 'eof',
  target: ['es2022'],
  charset: 'utf8',
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
  define: { 'process.env.NODE_ENV': '"production"' },
})
const notices = ['react', 'react-dom', 'lucide-react', 'scheduler'].map((name) => {
  const license = resolve(req.resolve(name + '/package.json', { paths }), '..', 'LICENSE')
  return name + '\n' + readFileSync(license, 'utf8')
})
writeFileSync('dist/licenses.txt', notices.join('\n\n'))
console.log('PageKit · 前端构建完成')
