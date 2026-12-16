// Gera, para cada exercício, uma imagem com 6 momentos do movimento (pasta shots/).
// Rode com: npm run imagens
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { preparar, quadroNoTempo } from '../src/boneco/animacao'
import { cenaParaSvg, montarCena } from '../src/boneco/desenho'
import { EXERCICIOS } from '../src/exercicios'

test('gera imagens de conferência', () => {
  mkdirSync('shots', { recursive: true })
  for (const ex of EXERCICIOS) {
    const prep = preparar(ex)
    const quadros = Array.from({ length: 6 }, (_, i) => {
      const t = (prep.total * i) / 6
      const svg = cenaParaSvg(montarCena(ex, quadroNoTempo(prep, t), { destacar: true }), { tamanho: 450 })
      return `<figure>${svg}<figcaption>${t.toFixed(2)} s</figcaption></figure>`
    })
    writeFileSync(`shots/${ex.id}.html`, `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0E0F12;color:#C9C5BF;font:14px sans-serif;display:flex;flex-wrap:wrap;width:1350px}figure{margin:0}figcaption{text-align:center;padding:4px}</style>${quadros.join('')}`)
  }
})
