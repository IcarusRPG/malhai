// Folha de conferência: 6 momentos de cada exercício pedido, numa página só (shots/conferir.html).
// Rode com: CONF_IDS=id1,id2 npx vitest run scripts/conferir.test.ts && python scripts/conferir.py
import { mkdirSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { preparar, quadroNoTempo } from '../src/boneco/animacao'
import { cenaParaSvg, montarCena } from '../src/boneco/desenho'
import { TODOS } from '../src/exercicios'

test.skipIf(!process.env.CONF_IDS)('folha de conferência', () => {
  mkdirSync('shots', { recursive: true })
  const ids = (process.env.CONF_IDS ?? '').split(',').filter(Boolean)
  const linhas = ids.map((id) => {
    const ex = TODOS.find((e) => e.id === id)
    if (!ex || !ex.animacao.poses?.length) return `<div class="l"><b>${id}</b> sem animação</div>`
    const prep = preparar(ex)
    const figs = Array.from({ length: 6 }, (_, i) => {
      const t = (prep.total * i) / 6
      return cenaParaSvg(montarCena(ex, quadroNoTempo(prep, t), { destacar: true }), { tamanho: Number(process.env.CONF_TAM ?? 190) })
    })
    return `<div class="l"><b>${id}</b>${figs.join('')}</div>`
  })
  writeFileSync('shots/conferir.html', `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#0E0F12;color:#C9C5BF;font:13px sans-serif;width:1160px}.l{display:flex;align-items:center;flex-wrap:wrap}.l b{width:1160px;padding:2px 6px}</style>${linhas.join('')}`)
})
