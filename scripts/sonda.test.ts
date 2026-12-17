// Mostra posições de juntas para ajustar poses: SONDA_EX=id SONDA_J=junta1,junta2
import { test } from 'vitest'
import { preparar, quadroNaFracao } from '../src/boneco/animacao'
import { porId } from '../src/exercicios'
test.skipIf(!process.env.SONDA_EX)('sonda', () => {
  const prep = preparar(porId(process.env.SONDA_EX!)!)
  for (const u of [0, 0.25, 0.5, 0.75, 1]) {
    const q = quadroNaFracao(prep, u)
    console.log(u, (process.env.SONDA_J ?? 'cotoveloD').split(',').map((j) => `${j}=${q.posicoes[j as 'quadril'].map((n) => n.toFixed(1))}`).join(' '))
  }
})
