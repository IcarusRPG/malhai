import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/**
 * Gera o service worker depois do build, com a lista de todos os arquivos de dist.
 * Assim o app inteiro fica guardado no aparelho na primeira visita e abre sem internet.
 */
function serviceWorker(): Plugin {
  let saida = 'dist'
  return {
    name: 'malhai-service-worker',
    apply: 'build',
    configResolved(c) { saida = c.build.outDir },
    closeBundle() {
      const arquivos: string[] = []
      const andar = (pasta: string) => {
        for (const nome of readdirSync(pasta)) {
          const caminho = join(pasta, nome)
          if (statSync(caminho).isDirectory()) andar(caminho)
          else arquivos.push(relative(saida, caminho).replaceAll('\\', '/'))
        }
      }
      andar(saida)
      // Vídeos não entram: ficam guardados só os do treino e os dos exercícios abertos (ver sw-modelo.js).
      const lista = arquivos.filter((a) => a !== 'sw.js' && !a.endsWith('.mp4')).sort()
      const hash = createHash('sha256')
      for (const a of lista) hash.update(a).update(readFileSync(join(saida, a)))
      const versao = hash.digest('hex').slice(0, 12)
      const modelo = readFileSync('src/sw-modelo.js', 'utf8')
      writeFileSync(join(saida, 'sw.js'), modelo
        .replace('__VERSAO__', versao)
        .replace('__ARQUIVOS__', JSON.stringify(['./', ...lista.map((a) => `./${a}`)])))
    },
  }
}

// Caminhos relativos: o mesmo build funciona no GitHub Pages (/malhai/) e na rede local.
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  server: { host: true },
  preview: { host: true },
})
