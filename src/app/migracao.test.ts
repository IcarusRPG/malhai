import { beforeEach, describe, expect, test } from 'vitest'
import { gravar, ler, apagarTudo } from '../dados/armazenamento'
import { EXERCICIOS } from '../exercicios'
import { VERSAO_REGRAS } from '../treino/config'
import { montarPlano } from '../treino/regras'
import type { Perfil, Plano } from '../treino/tipos'
import { migrarPlano, migrarTriagem } from './migracao'

const perfil: Perfil = {
  nome: 'Teste', nascimento: '1990-01-01', alturaCm: 175, pesoKg: 80, objetivo: 'perder-gordura', nivel: 'iniciante',
  local: 'academia', equipamentos: ['barra', 'banco', 'halteres', 'esteira'], diasPorSemana: 6, minutosPorTreino: 60,
  cardioMinutosSemana: 0, cardioOnde: [],
  triagem: { liberado: true, data: '2026-12-01', versao: 1 },
}
// Plano salvo pela versão anterior: sem versão, sem dias da semana, 6 dias de força com HIIT em todos.
const antigo = {
  criadoEm: '2026-12-01T10:00:00.000Z', motivo: 'para caber em 60 minutos', avisoRepeticao: true,
  dias: Array.from({ length: 6 }, (_, i) => ({
    nome: `Treino ${'ABCDEF'[i]}`, minutosEstimados: 60,
    itens: [{ exercicioId: 'agachamento-barra', series: 2, repeticoes: [12, 15], descanso: 60 }],
    hiit: { exercicioId: 'polichinelo', preparo: 10, esforco: 20, descanso: 40, rodadas: 6 },
  })),
} as unknown as Plano

describe('planos salvos na versão antiga', () => {
  beforeEach(() => apagarTudo())

  test('são refeitos com aviso, e o treino em andamento é descartado', () => {
    gravar('perfil', perfil)
    gravar('plano', antigo)
    gravar('sessao', { diaIndice: 5, iniciadaEm: 0, itens: [], itemAtual: 0, serieAtual: 1, cargas: {}, feitas: [] })
    gravar('historico', [{ data: '2026-12-01T10:00:00.000Z', diaIndice: 0, nomeDia: 'Treino A', duracaoSeg: 60, feitas: [] }])
    expect(migrarPlano(new Date(2026, 11, 16))).toBe(true)
    const novo = ler('plano')!
    expect(novo.versao).toBe(VERSAO_REGRAS)
    expect(novo.dias.filter((d) => d.tipo === 'forca')).toHaveLength(3)
    expect(ler('avisoNovoPlano')).toBe(true)
    expect(ler('sessao')).toBeNull()
    expect(ler('historico')).toHaveLength(1)
  })

  test('plano atual não muda', () => {
    gravar('perfil', perfil)
    const atual = montarPlano(perfil, EXERCICIOS, new Date(2026, 11, 16))
    gravar('plano', atual)
    expect(migrarPlano()).toBe(false)
    expect(ler('plano')).toEqual(atual)
    expect(ler('avisoNovoPlano')).toBeNull()
  })

  test('sem perfil, o plano antigo sai e o app volta ao começo sem travar', () => {
    gravar('plano', antigo)
    expect(migrarPlano()).toBe(true)
    expect(ler('plano')).toBeNull()
  })
})

describe('perfis antigos com as respostas de saúde', () => {
  beforeEach(() => apagarTudo())

  test('guardam só o resultado, a data e a versão', () => {
    const { triagem: _, ...semTriagem } = perfil
    gravar('perfil', { ...semTriagem, saude: { dorPeito: false, cardiaco: true, lesao: false, gravidez: false, outroMotivo: false } } as unknown as Perfil)
    gravar('rascunho', { nome: 'X', saude: { dorPeito: true } } as unknown as Partial<Perfil>)
    expect(migrarTriagem(new Date(2026, 11, 16))).toBe(true)
    const p = ler('perfil') as Perfil & { saude?: unknown }
    expect(p.saude).toBeUndefined()
    expect(p.triagem).toEqual({ liberado: false, data: '2026-12-16', versao: 1 })
    expect((ler('rascunho') as { saude?: unknown }).saude).toBeUndefined()
    expect(migrarTriagem()).toBe(false)
  })
})
