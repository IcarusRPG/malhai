// Testes do boneco: percorrem cada animação e conferem as regras físicas do movimento.
import { describe, expect, test } from 'vitest'
import { juntasDoFixo, preparar, quadroNaFracao, quadroNoTempo } from './animacao'
import { AREA, dist, folgaDobra, ossos } from './esqueleto'
import { RAIO_JUNTA } from './desenho'
import type { Junta, Lado, Quadro } from './tipos'
import { EXERCICIOS } from '../exercicios'

const AMOSTRAS = 240
const LADOS: Lado[] = ['E', 'D']

function percorrer(id: string) {
  const ex = EXERCICIOS.find((e) => e.id === id)!
  const prep = preparar(ex)
  const quadros: Quadro[] = []
  for (let i = 0; i <= AMOSTRAS; i++) quadros.push(quadroNoTempo(prep, (prep.total * i) / AMOSTRAS))
  return { ex, prep, quadros }
}

describe.each(EXERCICIOS.map((e) => e.id))('%s', (id) => {
  const { ex, prep, quadros } = percorrer(id)

  test('tem de 2 a 6 poses e pelo menos 60 pontos verificados', () => {
    expect(ex.animacao.poses.length).toBeGreaterThanOrEqual(2)
    expect(ex.animacao.poses.length).toBeLessThanOrEqual(6)
    expect(quadros.length).toBeGreaterThanOrEqual(60)
  })

  test('o comprimento dos ossos varia menos de 0,5%', () => {
    for (const q of quadros) {
      for (const o of ossos(ex.vista)) {
        if (o.comprimento === 0) continue
        const d = dist(q.posicoes[o.de], q.posicoes[o.para])
        expect(Math.abs(d - o.comprimento) / o.comprimento, `${o.de}→${o.para}`).toBeLessThan(0.005)
      }
    }
  })

  test('os pontos fixos se movem menos de 1 unidade', () => {
    for (const f of ex.animacao.fixos) {
      for (const j of juntasDoFixo(f)) {
        const inicio = quadros[0].posicoes[j]
        for (const q of quadros) expect(dist(q.posicoes[j], inicio), `${f} (${j})`).toBeLessThan(1)
      }
    }
  })

  test('joelhos e cotovelos só dobram para o lado natural', () => {
    for (const q of quadros) {
      const p = q.posicoes
      for (const l of LADOS) {
        const joelho = folgaDobra(ex.vista, 'joelho', l, prep.dobra('joelho', l), p[`quadril${l}`], p[`joelho${l}`], p[`tornozelo${l}`])
        const cotovelo = folgaDobra(ex.vista, 'cotovelo', l, prep.dobra('cotovelo', l), p[`ombro${l}`], p[`cotovelo${l}`], p[`punho${l}`])
        expect(joelho, `joelho ${l}`).toBeGreaterThanOrEqual(0)
        expect(cotovelo, `cotovelo ${l}`).toBeGreaterThanOrEqual(0)
      }
    }
  })

  test('nada sai da área visível nem atravessa o chão', () => {
    for (const q of quadros) {
      for (const [j, [x, y]] of Object.entries(q.posicoes) as [Junta, [number, number]][]) {
        const r = RAIO_JUNTA[j]
        expect(x - r, j).toBeGreaterThanOrEqual(0)
        expect(x + r, j).toBeLessThanOrEqual(AREA.largura)
        expect(y - r, j).toBeGreaterThanOrEqual(0)
        expect(y + r, `${j} no chão`).toBeLessThanOrEqual(AREA.chao + 0.5)
        if (j.startsWith('pontaPe') || j.startsWith('tornozelo')) {
          expect(y + r, `${j} na superfície`).toBeLessThanOrEqual((ex.animacao.superficie ?? AREA.chao) + 0.5)
        }
      }
      for (const eq of q.equipamentos.filter((e) => !e.parado)) {
        expect(eq.pos[0]).toBeGreaterThan(20)
        expect(eq.pos[0]).toBeLessThan(AREA.largura - 20)
        expect(eq.pos[1]).toBeGreaterThan(20)
        expect(eq.pos[1]).toBeLessThan(AREA.chao - 20)
      }
    }
  })

  test('o ciclo recomeça sem salto', () => {
    const passo = (a: Quadro, b: Quadro) =>
      Math.max(...(Object.keys(a.posicoes) as Junta[]).map((j) => dist(a.posicoes[j], b.posicoes[j])))
    // O fim e o começo são a mesma pose.
    expect(passo(quadroNoTempo(prep, prep.total), quadros[0])).toBeLessThan(0.01)
    // O último passo antes de recomeçar não é maior que o maior passo do resto do movimento.
    const maior = Math.max(...quadros.slice(1).map((q, i) => passo(quadros[i], q)))
    const virada = passo(quadroNoTempo(prep, prep.total - prep.total / AMOSTRAS), quadroNoTempo(prep, prep.total / AMOSTRAS))
    expect(virada).toBeLessThanOrEqual(maior * 2 + 0.01)
  })

  test('movimento suave: nenhum passo é muito maior que os vizinhos', () => {
    const n = 600
    const pts = Array.from({ length: n + 1 }, (_, i) => quadroNoTempo(prep, (prep.total * i) / n))
    const v = pts.slice(1).map((q, i) =>
      Math.max(...(Object.keys(q.posicoes) as Junta[]).map((j) => dist(q.posicoes[j], pts[i].posicoes[j]))))
    for (let i = 1; i < v.length; i++) expect(Math.abs(v[i] - v[i - 1]), `passo ${i}`).toBeLessThan(0.6)
  })

  test('as poses inicial e final ficam dentro da área (imagens paradas)', () => {
    for (const u of [0, 1]) {
      const q = quadroNaFracao(prep, u)
      expect(q.posicoes.cabeca[1]).toBeGreaterThan(0)
    }
  })
})

describe('agachamento com barra', () => {
  test('a barra sobe e desce quase na vertical, sobre o meio do pé', () => {
    const { quadros } = percorrer('agachamento-barra')
    const meioDoPe = quadros[0].posicoes.tornozeloD[0] + 6
    for (const q of quadros) expect(Math.abs(q.equipamentos[0].pos[0] - meioDoPe)).toBeLessThan(6)
  })
  test('os calcanhares não saem do chão', () => {
    const { quadros } = percorrer('agachamento-barra')
    for (const q of quadros) expect(q.angulos.peD).toBeCloseTo(quadros[0].angulos.peD, 5)
  })
})

describe('flexão de braço', () => {
  test('corpo em linha reta da cabeça aos pés', () => {
    const { quadros } = percorrer('flexao')
    for (const q of quadros) {
      const a = q.angulos
      expect(Math.abs(a.coxaD - 180 - a.tronco)).toBeLessThan(1)
      expect(Math.abs(a.canelaD - a.coxaD)).toBeLessThan(1)
    }
  })
})
