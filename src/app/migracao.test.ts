import { beforeEach, describe, expect, test } from 'vitest'
import { gravar, ler, apagarTudo } from '../dados/armazenamento'
import { EXERCICIOS } from '../exercicios'
import { VERSAO_REGRAS } from '../treino/config'
import { montarPlano } from '../treino/regras'
import type { Perfil, Plano, RegistroTreino, Sessao } from '../treino/tipos'
import { migrarPlano, migrarTriagem } from './migracao'
import { apagarTreino, podeEditar, salvarTreino, treinosSalvos } from './treinos'
import { proximoDia } from '../treino/semana'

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
    gravar('sessao', { diaIndice: 5, iniciadaEm: 0, itens: [], itemAtual: 0, serieAtual: 1, cargas: {}, feitas: [] } as unknown as Sessao)
    gravar('historico', [{ data: '2026-12-01T10:00:00.000Z', diaIndice: 0, nomeDia: 'Treino A', duracaoSeg: 60, feitas: [] }])
    expect(migrarPlano(new Date(2026, 11, 16))).toBe(true)
    const novo = ler('plano')!
    expect(novo.versao).toBe(VERSAO_REGRAS)
    expect(novo.dias.filter((d) => d.tipo === 'forca')).toHaveLength(3)
    expect(ler('avisoNovoPlano')).toBe(true)
    expect(ler('sessao')).toBeNull()
    expect(ler('historico')).toHaveLength(1)
  })

  test('registros antigos ganham o id do dia, sem perder nada', () => {
    gravar('perfil', perfil)
    gravar('plano', antigo)
    const hist = [0, 3, 5].map((i) => ({ data: '2026-12-01T10:00:00.000Z', diaIndice: i, nomeDia: `Treino ${'ABCDEF'[i]}`, duracaoSeg: 60, feitas: [{ exercicioId: 'agachamento-barra', serie: 1, repeticoes: 10, cargaKg: 40 }] }))
    gravar('historico', hist as RegistroTreino[])
    migrarPlano(new Date(2026, 11, 16))
    const convertido = ler('historico')!
    // 6 dias: segunda a sábado. O id segue o dia da semana.
    expect(convertido.map((r) => r.diaId)).toEqual(['m0', 'm3', 'm5'])
    expect(convertido.map((r) => r.diaIndice)).toEqual([0, 3, 5])
    expect(convertido.map((r) => r.feitas)).toEqual(hist.map((r) => r.feitas))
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

/** Treino montado pela pessoa, com 3 dias. */
const proprio: Plano = {
  id: 't1', origem: 'proprio', nomeTreino: 'Meu treino', versao: 1, criadoEm: '2026-12-01T10:00:00.000Z',
  motivo: '', textoTempo: '', avisos: [], avisoRepeticao: false,
  dias: ['A', 'B', 'C'].map((n, i) => ({
    id: `d${n}`, nome: `Treino ${n}`, tipo: 'forca' as const, foco: 'livre' as const, diaSemana: i * 2, aquecimento: 5, minutosEstimados: 30,
    itens: [{ exercicioId: 'agachamento-barra', series: 3, repeticoes: [8, 12] as [number, number], descanso: 90 }],
  })),
}

describe('treino montado pela pessoa ou pelo personal', () => {
  beforeEach(() => apagarTudo())

  test('sobrevive a uma mudança de regras, com o treino em andamento', () => {
    gravar('perfil', perfil)
    gravar('plano', proprio)
    const sessao = { diaId: 'dB', iniciadaEm: 0, itens: [], itemAtual: 0, serieAtual: 1, cargas: {}, feitas: [] }
    gravar('sessao', sessao)
    expect(VERSAO_REGRAS).not.toBe(proprio.versao)
    expect(migrarPlano(new Date(2026, 11, 16))).toBe(false)
    expect(ler('plano')).toEqual(proprio)
    expect(ler('sessao')).toEqual(sessao)
    expect(ler('avisoNovoPlano')).toBeNull()
  })

  test('o do personal também não é refeito, e não pode ser editado no app', () => {
    const doPersonal = { ...proprio, origem: 'personal' as const }
    gravar('perfil', perfil)
    gravar('plano', doPersonal)
    expect(migrarPlano()).toBe(false)
    expect(ler('plano')).toEqual(doPersonal)
    expect(podeEditar(doPersonal)).toBe(false)
    expect(podeEditar(proprio)).toBe(true)
    expect(podeEditar(montarPlano(perfil, EXERCICIOS, new Date(2026, 11, 16)))).toBe(true)
  })

  test('apagar ou reordenar um dia não muda o histórico', () => {
    gravar('plano', proprio)
    const quarta = new Date(2026, 11, 16, 10)
    const hist: RegistroTreino[] = [{ data: quarta.toISOString(), diaId: 'dB', diaIndice: 1, nomeDia: 'Treino B', tipo: 'forca', duracaoSeg: 60, feitas: [] }]
    gravar('historico', hist)
    // Reordena: C, B, A. O B continua feito; o próximo é um dos outros.
    const reordenado = { ...proprio, dias: [...proprio.dias].reverse() }
    salvarTreino(reordenado, true)
    expect(ler('historico')).toEqual(hist)
    expect(proximoDia(reordenado, hist, quarta).id).not.toBe('dB')
    // Apaga o B: o registro continua lá, igual.
    const semB = { ...proprio, dias: proprio.dias.filter((d) => d.id !== 'dB') }
    salvarTreino(semB, true)
    expect(ler('historico')).toEqual(hist)
    expect(proximoDia(semB, hist, quarta).id).toBe('dA')
  })

  test('até 5 treinos salvos, um ativo; o ativo não é apagado', () => {
    gravar('plano', proprio)
    for (let i = 2; i <= 5; i++) expect(salvarTreino({ ...proprio, id: `t${i}` }, false)).toBe(true)
    expect(treinosSalvos()).toHaveLength(5)
    expect(salvarTreino({ ...proprio, id: 't6' }, false)).toBe(false)
    expect(apagarTreino('t1')).toBe(false)
    expect(apagarTreino('t3')).toBe(true)
    expect(treinosSalvos().map((t) => t.id)).toEqual(['t1', 't2', 't4', 't5'])
    salvarTreino({ ...proprio, id: 't5' }, true)
    expect(ler('plano')!.id).toBe('t5')
  })
})
