import { describe, expect, test } from 'vitest'
import { atividadesDaSemana, erroAtividade } from './semana'

const quarta = new Date(2026, 11, 16, 10)

describe('atividades registradas', () => {
  test('contam na semana em que foram feitas', () => {
    const r = atividadesDaSemana([
      { atividadeId: 'corrida', data: '2026-12-14', minutos: 30, km: 5 },
      { atividadeId: 'yoga', data: '2026-12-20', minutos: 45 },
      { atividadeId: 'natacao', data: '2026-12-13', minutos: 40 },
      { atividadeId: 'trilha', data: '2026-12-21', minutos: 90 },
    ], quarta)
    expect(r.lista.map((a) => a.atividadeId)).toEqual(['corrida', 'yoga'])
    expect(r.minutos).toBe(75)
    expect(r.km).toBe(5)
  })
  test('pedem atividade, data até hoje e duração', () => {
    expect(erroAtividade({}, quarta)).toMatch(/atividade/)
    expect(erroAtividade({ atividadeId: 'yoga', data: '2026-12-17', minutos: 30 }, quarta)).toMatch(/data/)
    expect(erroAtividade({ atividadeId: 'yoga', data: '2026-12-16', minutos: 0 }, quarta)).toMatch(/minutos/)
    expect(erroAtividade({ atividadeId: 'yoga', data: '2026-12-16', minutos: 30, km: -1 }, quarta)).toMatch(/distância/)
    expect(erroAtividade({ atividadeId: 'corrida', data: '2026-12-16', minutos: 30, km: 5 }, quarta)).toBe('')
  })
})
