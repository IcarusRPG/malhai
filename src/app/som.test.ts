import { describe, expect, test } from 'vitest'
import { eventosDoHiit, eventosDoTimer, SONS_FIM, textoAtraso, type EventoTimer } from './som'

/** Simula o relógio da tela conferindo o timer a cada `passo` ms. */
function rodar(fim: number, dur: number, de: number, ate: number, passo = 250): EventoTimer[] {
  const tocados: EventoTimer[] = []
  let antes = de
  for (let t = de + passo; t <= ate; t += passo) { tocados.push(...eventosDoTimer(fim, dur, antes, t)); antes = t }
  return tocados
}

describe('sons do timer', () => {
  test('descanso de 60 s: 3, 2, 1 e o fim uma vez só', () => {
    expect(rodar(60000, 0, 0, 65000)).toEqual(['contagem', 'contagem', 'contagem', 'fim'])
  })
  test('série de 40 s ou mais tem o toque da metade; menos que isso, não', () => {
    expect(rodar(45000, 45000, 0, 46000)).toEqual(['metade', 'contagem', 'contagem', 'contagem', 'fim'])
    expect(rodar(30000, 30000, 0, 31000)).toEqual(['contagem', 'contagem', 'contagem', 'fim'])
  })
  test('ao voltar para o app depois do fim, toca só o fim, uma vez', () => {
    // A tela ficou parada dos 50 s até 72 s (tela bloqueada): no retorno, só o fim.
    expect(eventosDoTimer(60000, 60000, 50000, 72000)).toEqual(['fim'])
    expect(eventosDoTimer(60000, 60000, 72000, 72250)).toEqual([])
  })
  test('várias contagens perdidas não viram rajada', () => {
    expect(eventosDoTimer(60000, 60000, 56000, 59500)).toEqual(['contagem'])
  })
  test('o aviso diz há quanto tempo acabou', () => {
    expect(textoAtraso('O descanso', 60000, 72000)).toBe('O descanso acabou há 12 s')
    expect(textoAtraso('O descanso', 60000, 61000)).toBe('')
    expect(textoAtraso('O descanso', 60000, 200000)).toBe('O descanso acabou há 2 min')
  })
  test('os três sons de fim duram cerca de 1 segundo', () => {
    for (const notas of Object.values(SONS_FIM)) {
      const fim = Math.max(...notas.map((n) => n.em + n.dur))
      expect(fim).toBeGreaterThan(0.7)
      expect(fim).toBeLessThan(1.5)
    }
  })
})

describe('sons do HIIT', () => {
  const fases = [
    { tipo: 'preparo' as const, inicio: 0, fim: 10 },
    { tipo: 'esforco' as const, inicio: 10, fim: 50 },
    { tipo: 'descanso' as const, inicio: 50, fim: 70 },
    { tipo: 'esforco' as const, inicio: 70, fim: 90 },
  ]
  test('troca de fase toca só o som da próxima fase, e o fim no fim', () => {
    const tocados: string[] = []
    let antes = 0
    for (let t = 250; t <= 92000; t += 250) { tocados.push(...eventosDoHiit(fases, antes, t)); antes = t }
    expect(tocados).toEqual([
      'contagem', 'contagem', 'contagem', 'esforco',
      'metade', 'contagem', 'contagem', 'contagem', 'descanso',
      'contagem', 'contagem', 'contagem', 'esforco',
      'contagem', 'contagem', 'contagem', 'fim',
    ])
  })
})
