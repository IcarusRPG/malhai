import { describe, expect, test } from 'vitest'
import { EXERCICIOS } from '../exercicios'
import {
  alternativasPara, avaliar, duracaoDia, exerciciosPermitidos, idadeEm, montarPlano, prescricao,
} from './regras'
import type { Local, Nivel, Objetivo, Perfil } from './tipos'

const HOJE = new Date(2026, 11, 16)
const SEM_RISCO = { dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false }

function perfil(extra: Partial<Perfil> = {}): Perfil {
  return {
    nome: 'Teste', nascimento: '1995-05-10', alturaCm: 170, pesoKg: 70,
    objetivo: 'ganhar-massa', nivel: 'intermediario', local: 'academia',
    equipamentos: ['barra', 'banco', 'halteres', 'esteira'],
    diasPorSemana: 3, minutosPorTreino: 45, cardioMinutosSemana: 60, cardioOnde: ['parque'],
    saude: SEM_RISCO, ...extra,
  }
}

const EQUIP_POR_LOCAL: Record<Local, Perfil['equipamentos']> = {
  academia: ['barra', 'banco', 'halteres', 'esteira'],
  casa: ['halteres'],
  'ar-livre': [],
}

describe('idade e saúde', () => {
  test('calcula a idade considerando o aniversário', () => {
    expect(idadeEm('2008-12-16', HOJE)).toBe(18)
    expect(idadeEm('2008-12-17', HOJE)).toBe(17)
  })
  test('menores de 18 anos não recebem treino', () => {
    const p = perfil({ nascimento: '2010-01-01' })
    expect(avaliar(p, HOJE)).toEqual({ liberado: false, motivo: 'menor' })
    expect(() => montarPlano(p, EXERCICIOS, HOJE)).toThrow()
  })
  test.each(Object.keys(SEM_RISCO))('resposta de risco "%s" bloqueia o treino', (chave) => {
    const p = perfil({ saude: { ...SEM_RISCO, [chave]: true } })
    expect(avaliar(p, HOJE)).toEqual({ liberado: false, motivo: 'saude' })
    expect(() => montarPlano(p, EXERCICIOS, HOJE)).toThrow()
  })
  test('sem risco e adulto, libera', () => {
    expect(avaliar(perfil(), HOJE)).toEqual({ liberado: true })
  })
})

describe('montagem do treino', () => {
  const objetivos: Objetivo[] = ['perder-gordura', 'ganhar-massa', 'definir', 'forca', 'condicionamento', 'saude']
  const niveis: Nivel[] = ['iniciante', 'intermediario', 'avancado']
  const locais: Local[] = ['academia', 'casa', 'ar-livre']
  const minutos = [20, 30, 45, 60]

  for (const local of locais) {
    test(`monta treino sem erro para ${local}, em todas as combinações`, () => {
      for (const objetivo of objetivos) for (const nivel of niveis) for (const min of minutos) for (const dias of [2, 3, 4, 5, 6]) {
        const p = perfil({ local, equipamentos: EQUIP_POR_LOCAL[local], objetivo, nivel, minutosPorTreino: min, diasPorSemana: dias })
        const plano = montarPlano(p, EXERCICIOS, HOJE)
        const permitidos = new Set(exerciciosPermitidos(p, EXERCICIOS).map((e) => e.id))
        expect(plano.dias).toHaveLength(dias)
        for (const dia of plano.dias) {
          expect(dia.itens.length, `${local}/${objetivo}/${nivel}/${min}`).toBeGreaterThanOrEqual(2)
          // O treino cabe no tempo informado.
          expect(duracaoDia(dia.itens, dia.hiit), `${local}/${objetivo}/${nivel}/${min}`).toBeLessThanOrEqual(min * 60)
          // Só entram exercícios compatíveis com local, equipamento e nível.
          for (const i of dia.itens) expect(permitidos.has(i.exercicioId)).toBe(true)
          if (dia.hiit) expect(permitidos.has(dia.hiit.exercicioId)).toBe(true)
        }
        expect(plano.motivo.length).toBeGreaterThan(20)
      }
    })
  }

  test('ao ar livre sem equipamento, não entra nada que precise de aparelho', () => {
    const plano = montarPlano(perfil({ local: 'ar-livre', equipamentos: [] }), EXERCICIOS, HOJE)
    for (const dia of plano.dias) for (const i of dia.itens) {
      expect(EXERCICIOS.find((e) => e.id === i.exercicioId)!.equipamento).toEqual([])
    }
  })

  test('iniciante não recebe exercício de nível intermediário', () => {
    const plano = montarPlano(perfil({ nivel: 'iniciante' }), EXERCICIOS, HOJE)
    for (const dia of plano.dias) for (const i of dia.itens) {
      expect(EXERCICIOS.find((e) => e.id === i.exercicioId)!.nivel).toBe('iniciante')
    }
  })

  test('iniciante começa mais leve: menos séries e mais descanso', () => {
    for (const o of objetivos) {
      const ini = prescricao(o, 'iniciante')
      const inter = prescricao(o, 'intermediario')
      expect(ini.series).toBeLessThanOrEqual(inter.series)
      expect(ini.descanso).toBeGreaterThanOrEqual(inter.descanso - 30)
      expect(ini.repeticoes[0]).toBeGreaterThanOrEqual(inter.repeticoes[0])
    }
  })

  test('nunca sugere carga em quilos', () => {
    const plano = montarPlano(perfil(), EXERCICIOS, HOJE)
    expect(JSON.stringify(plano)).not.toMatch(/kg|quilo/i)
  })

  test('avisa quando há repetição de exercícios entre os dias', () => {
    const plano = montarPlano(perfil({ diasPorSemana: 5 }), EXERCICIOS, HOJE)
    expect(plano.avisoRepeticao).toBe(true)
  })

  test('cardio vira uma orientação com os minutos e o local', () => {
    const plano = montarPlano(perfil({ cardioMinutosSemana: 90, cardioOnde: ['bicicleta', 'parque'] }), EXERCICIOS, HOJE)
    expect(plano.cardio).toContain('90 minutos')
    expect(plano.cardio).toContain('de bicicleta')
  })

  test('alternativas respeitam equipamento, nível e medida', () => {
    const p = perfil({ local: 'casa', equipamentos: [] })
    const alt = alternativasPara('flexao', p, EXERCICIOS, ['flexao'])
    for (const e of alt) {
      expect(e.equipamento).toEqual([])
      expect(e.medida).toBe('repeticoes')
    }
  })
})
