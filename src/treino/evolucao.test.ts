import { describe, expect, test } from 'vitest'
import { porId } from '../exercicios'
import { maximoEstimado, medidasDo, pontos, recordes, sessoesDoExercicio, valorNaSessao } from './evolucao'
import type { RegistroTreino } from './tipos'

const reg = (data: string, feitas: RegistroTreino['feitas']): RegistroTreino => ({ data, diaIndice: 0, nomeDia: 'A', duracaoSeg: 100, feitas })
const HOJE = new Date('2026-12-16T12:00:00Z')

describe('evolução de um exercício', () => {
  test('sem registro, sem sessões', () => {
    expect(sessoesDoExercicio([], 'supino-reto')).toEqual([])
    expect(recordes([], ['peso'])).toEqual([])
  })

  test('maior peso, volume e máximo estimado', () => {
    const s = sessoesDoExercicio([reg('2026-12-10T10:00:00Z', [
      { exercicioId: 'supino-reto', serie: 1, repeticoes: 10, cargaKg: 40 },
      { exercicioId: 'supino-reto', serie: 2, repeticoes: 12, cargaKg: 42 },
      { exercicioId: 'flexao', serie: 1, repeticoes: 10 },
    ])], 'supino-reto')
    expect(valorNaSessao(s[0], 'peso')).toBe(42)
    expect(valorNaSessao(s[0], 'volume')).toBe(40 * 10 + 42 * 12)
    // A série de 12 repetições não entra no máximo estimado.
    expect(valorNaSessao(s[0], 'maximo')).toBeCloseTo(maximoEstimado(40, 10), 1)
  })

  test('sem série de até 10 repetições, não há máximo estimado', () => {
    const s = sessoesDoExercicio([reg('2026-12-10T10:00:00Z', [{ exercicioId: 'supino-reto', serie: 1, repeticoes: 15, cargaKg: 30 }])], 'supino-reto')
    expect(valorNaSessao(s[0], 'maximo')).toBeUndefined()
  })

  test('um lado de cada vez soma os dois lados no volume', () => {
    const s = sessoesDoExercicio([reg('2026-12-10T10:00:00Z', [
      { exercicioId: 'remada-unilateral-halter', serie: 1, repeticoes: 10, cargaKg: 12, cargaKgEsquerda: 10 },
    ])], 'remada-unilateral-halter')
    expect(valorNaSessao(s[0], 'volume')).toBe(220)
    expect(valorNaSessao(s[0], 'peso')).toBe(12)
  })

  test('peso do corpo mostra repetições e tempo mostra segundos', () => {
    expect(medidasDo(porId('flexao')!)).toEqual(['repeticoes', 'totalRepeticoes'])
    expect(medidasDo(porId('prancha')!)).toEqual(['segundos'])
    expect(medidasDo(porId('rosca-direta')!)).toEqual(['peso', 'volume', 'maximo'])
  })

  test('período filtra as sessões e os recordes guardam a data', () => {
    const hist = [
      reg('2026-01-10T10:00:00Z', [{ exercicioId: 'flexao', serie: 1, repeticoes: 15 }]),
      reg('2026-11-30T10:00:00Z', [{ exercicioId: 'flexao', serie: 1, repeticoes: 8 }]),
      reg('2026-12-14T10:00:00Z', [{ exercicioId: 'flexao', serie: 1, repeticoes: 10 }]),
    ]
    const s = sessoesDoExercicio(hist, 'flexao')
    expect(pontos(s, 'repeticoes', 30, HOJE).map((p) => p.valor)).toEqual([8, 10])
    expect(pontos(s, 'repeticoes', 365, HOJE)).toHaveLength(3)
    expect(recordes(s, ['repeticoes'])[0]).toEqual({ medida: 'repeticoes', valor: 15, data: '2026-01-10T10:00:00Z' })
  })
})
