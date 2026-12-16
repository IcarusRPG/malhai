// Acertos da rodada 2: costas alternadas para iniciante, caminhada opcional, saltos e catálogo nas regras.
import { describe, expect, test } from 'vitest'
import { CATALOGO_REGRAS } from '../exercicios'
import { itemDoCatalogo } from '../catalogo'
import { montarPlano, triar } from './regras'
import type { Perfil } from './tipos'

const HOJE = new Date(2026, 11, 16, 12)
const SEM_RISCO = { dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false }
const perfil = (extra: Partial<Perfil> = {}): Perfil => ({
  nome: 'Teste', nascimento: '1995-05-10', alturaCm: 170, pesoKg: 70,
  objetivo: 'ganhar-massa', nivel: 'iniciante', local: 'academia',
  equipamentos: ['barra', 'anilha', 'banco', 'halteres', 'esteira', 'polia'],
  diasPorSemana: 3, minutosPorTreino: 45, cardioMinutosSemana: 0, cardioOnde: [],
  triagem: triar(SEM_RISCO, HOJE), ...extra,
})
const costasDoDia = (p: ReturnType<typeof montarPlano>) =>
  p.dias.filter((d) => d.tipo === 'forca').map((d) => d.itens.map((i) => i.exercicioId)
    .filter((id) => ['Costas', 'Dorsais'].includes(itemDoCatalogo(id)!.grupoPrincipal)))

describe('iniciante na academia', () => {
  test.each([30, 45, 60])('alterna o exercício de costas entre os dias (%i min)', (minutos) => {
    const dias = costasDoDia(montarPlano(perfil({ minutosPorTreino: minutos }), CATALOGO_REGRAS, HOJE))
    expect(dias.every((d) => d.length > 0)).toBe(true)
    // Dois dias de força seguidos nunca repetem o mesmo exercício de costas.
    for (let k = 1; k < dias.length; k++) expect(dias[k][0]).not.toBe(dias[k - 1][0])
    expect(new Set(dias.flat()).size).toBeGreaterThanOrEqual(2)
  })

  test('com 45 minutos ou mais, ganha caminhada opcional no fim, sem séries a mais', () => {
    const com = montarPlano(perfil({ minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    const sem = montarPlano(perfil({ minutosPorTreino: 30 }), CATALOGO_REGRAS, HOJE)
    const forca = com.dias.filter((d) => d.tipo === 'forca')
    expect(forca.some((d) => (d.caminhadaOpcional ?? 0) >= 5)).toBe(true)
    for (const d of forca) {
      expect(d.caminhadaOpcional ?? 0).toBeLessThanOrEqual(15)
      expect(d.minutosEstimados + (d.caminhadaOpcional ?? 0)).toBeLessThanOrEqual(60)
    }
    expect(sem.dias.some((d) => d.caminhadaOpcional)).toBe(false)
    const intermediario = montarPlano(perfil({ minutosPorTreino: 60, nivel: 'intermediario' }), CATALOGO_REGRAS, HOJE)
    expect(intermediario.dias.some((d) => d.caminhadaOpcional)).toBe(false)
  })

  test('nunca recebe exercício com saltos', () => {
    const p = montarPlano(perfil({ objetivo: 'perder-gordura', minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    const ids = p.dias.flatMap((d) => [...d.itens.map((i) => i.exercicioId), d.hiit?.exercicioId].filter(Boolean) as string[])
    expect(ids.filter((id) => itemDoCatalogo(id)!.impacto === 'alto')).toEqual([])
  })
})

describe('regras com o catálogo', () => {
  test('nenhum plano usa item fora do gerador, técnico ou sem animação', () => {
    for (const nivel of ['iniciante', 'intermediario', 'avancado'] as const) {
      const p = montarPlano(perfil({ nivel, diasPorSemana: 5, minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
      for (const id of p.dias.flatMap((d) => d.itens.map((i) => i.exercicioId))) {
        expect(itemDoCatalogo(id)!.noGerador, id).toBe(true)
        expect(CATALOGO_REGRAS.some((e) => e.id === id), id).toBe(true)
      }
    }
  })
})
