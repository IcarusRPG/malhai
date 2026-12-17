// Mostra onde o movimento dá tranco: PASSOS_EX=id
import { test } from 'vitest'
import { preparar, quadroNoTempo } from '../src/boneco/animacao'
import { dist } from '../src/boneco/esqueleto'
import { TODOS } from '../src/exercicios'
import type { Junta } from '../src/boneco/tipos'
test.skipIf(!process.env.PASSOS_EX)('passos', () => {
  for (const id of (process.env.PASSOS_EX ?? '').split(',')) {
    const prep = preparar(TODOS.find((e) => e.id === id)!)
    const n = 600
    const pts = Array.from({ length: n + 1 }, (_, i) => quadroNoTempo(prep, (prep.total * i) / n))
    const v = pts.slice(1).map((q, i) => {
      let m = 0, jm = ''
      for (const j of Object.keys(q.posicoes) as Junta[]) { const d = dist(q.posicoes[j], pts[i].posicoes[j]); if (d > m) { m = d; jm = j } }
      return { m, jm }
    })
    const ruins = []
    for (let i = 1; i < v.length; i++) if (Math.abs(v[i].m - v[i - 1].m) >= 0.6) ruins.push(`${i}:${v[i].jm} ${v[i - 1].m.toFixed(2)}→${v[i].m.toFixed(2)}`)
    console.log(id, 'maior passo', Math.max(...v.map((x) => x.m)).toFixed(2), ruins.slice(0, 6).join(' | '))
  }
})
