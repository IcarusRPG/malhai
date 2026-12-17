// Onde cada ponta/tornozelo chega mais perto do chão: CHAO_EX=id
import { test } from 'vitest'
import { preparar, quadroNaFracao } from '../src/boneco/animacao'
import { TODOS } from '../src/exercicios'
test.skipIf(!process.env.CHAO_EX)('chao', () => {
  const prep = preparar(TODOS.find((e) => e.id === process.env.CHAO_EX)!)
  for (const j of ['pontaPeE', 'pontaPeD', 'tornozeloE', 'tornozeloD', 'joelhoE', 'joelhoD'] as const) {
    let m = -1, u0 = 0
    for (let i = 0; i <= 400; i++) { const y = quadroNaFracao(prep, i / 400).posicoes[j][1]; if (y > m) { m = y; u0 = i / 400 } }
    console.log(j, m.toFixed(2), 'em u=', u0)
  }
})
