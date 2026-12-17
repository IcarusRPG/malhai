import { describe, expect, test } from 'vitest'
import { EXERCICIOS } from '../exercicios'
import { montarPlano } from './regras'
import { concluirSerie, indiceDaVez, novaSessao, registroCardio, registroDe, sessaoTemAlgo, sessaoTerminou, trocarExercicio } from './sessao'
import { forcaSeguida, proximoDia } from './semana'
import type { Perfil, Plano } from './tipos'

const perfil: Perfil = {
  nome: 'Teste', nascimento: '1990-01-01', alturaCm: 175, pesoKg: 80, objetivo: 'ganhar-massa', nivel: 'intermediario',
  local: 'academia', equipamentos: ['barra', 'banco', 'halteres', 'esteira', 'polia'], diasPorSemana: 3, minutosPorTreino: 45,
  cardioMinutosSemana: 0, cardioOnde: [],
  triagem: { liberado: true, data: '2026-12-01', versao: 1 },
}
const plano = montarPlano(perfil, EXERCICIOS, new Date(2026, 11, 16))
const id = (i: number, p: Plano = plano) => p.dias[i].id

describe('sessão de treino', () => {
  test('percorre todas as séries, com descanso entre elas e sem descanso no fim', () => {
    let s = novaSessao(plano, id(0), 0)
    const total = s.itens.reduce((n, i) => n + i.series, 0)
    let t = 0
    for (let k = 0; k < total; k++) {
      expect(sessaoTerminou(s)).toBe(false)
      const item = s.itens[s.itemAtual]
      s = concluirSerie(s, { repeticoes: 10, cargaKg: 20 }, t)
      if (k < total - 1) expect(s.descansoAte).toBe(t + item.descanso * 1000)
      t += 60000
    }
    expect(sessaoTerminou(s)).toBe(true)
    expect(s.descansoAte).toBeUndefined()
    expect(s.feitas).toHaveLength(total)
    const r = registroDe(s, plano, t)
    expect(r.duracaoSeg).toBe(t / 1000)
    expect(r.tipo).toBe('forca')
    expect(r.nomeDia).toBe(plano.dias[0].nome)
  })

  test('a sessão sobrevive a salvar e ler de novo (recarregar a página)', () => {
    let s = novaSessao(plano, id(1), 1000)
    s = concluirSerie(s, { repeticoes: 8, cargaKg: 30 }, 5000)
    const lida = JSON.parse(JSON.stringify(s))
    expect(lida).toEqual(s)
    expect(lida.serieAtual).toBe(2)
  })

  test('trocar exercício mantém as séries e muda só o atual', () => {
    const s = novaSessao(plano, id(0), 0)
    const t = trocarExercicio(s, 'afundo')
    expect(t.itens[0].exercicioId).toBe('afundo')
    expect(t.itens[0].series).toBe(s.itens[0].series)
    expect(t.itens.slice(1)).toEqual(s.itens.slice(1))
  })

  test('o treino começa pelo aquecimento e aplica a versão sugerida', () => {
    const s = novaSessao(plano, id(0), 0, { [plano.dias[0].itens[0].exercicioId]: 'afundo' })
    expect(s.aquecimento).toBe('pendente')
    expect(s.itens[0].exercicioId).toBe('afundo')
  })

  test('HIIT sozinho conta no histórico', () => {
    const s = novaSessao(plano, id(0), 0)
    expect(sessaoTemAlgo(s)).toBe(false)
    expect(sessaoTemAlgo({ ...s, hiitFeito: true })).toBe(true)
  })
})

describe('bi-set', () => {
  test('alterna os dois exercícios e só descansa no fim de cada rodada', () => {
    const base = novaSessao(plano, id(0), 0)
    const [a, b] = base.itens
    let s = { ...base, itens: [{ ...a, conjugado: true, series: 3, descanso: 0 }, { ...b, series: 3, descanso: 90 }, ...base.itens.slice(2)] }
    const ordem: [string, number, number | undefined][] = []
    for (let k = 0; k < 6; k++) {
      const atual = s.itens[indiceDaVez(s)].exercicioId
      const serie = s.serieAtual
      s = concluirSerie(s, { repeticoes: 10 }, 1000)
      ordem.push([atual, serie, s.descansoAte])
      s = { ...s, descansoAte: undefined }
    }
    expect(ordem).toEqual([
      [a.exercicioId, 1, undefined], [b.exercicioId, 1, 91000],
      [a.exercicioId, 2, undefined], [b.exercicioId, 2, 91000],
      [a.exercicioId, 3, undefined], [b.exercicioId, 3, 91000],
    ])
    expect(s.itemAtual).toBe(2)
    expect(s.feitas.map((f) => f.exercicioId)).toEqual([a, b, a, b, a, b].map((i) => i.exercicioId))
  })
})

describe('semana', () => {
  // 16/12/2026 é uma quarta. Com 3 dias, o plano cai em segunda, quarta e sexta.
  const quarta = new Date(2026, 11, 16, 10)
  const registro = (diaId: string, data: Date) => ({ data: data.toISOString(), diaId, nomeDia: '', tipo: 'forca' as const, duracaoSeg: 100, feitas: [] })

  test('os treinos caem em segunda, quarta e sexta', () => {
    expect(plano.dias.map((d) => d.diaSemana)).toEqual([0, 2, 4])
  })

  test('o treino de hoje é o marcado para hoje; se já foi feito, o primeiro que falta', () => {
    expect(proximoDia(plano, [], quarta)).toEqual({ id: id(1), ehHoje: true, semanaCompleta: false })
    expect(proximoDia(plano, [registro(id(1), quarta)], quarta)).toEqual({ id: id(0), ehHoje: false, semanaCompleta: false })
    const semanaPassada = registro(id(1), new Date(2026, 11, 9))
    expect(proximoDia(plano, [semanaPassada], quarta).id).toBe(id(1))
    const tudo = [0, 1, 2].map((i) => registro(id(i), quarta))
    expect(proximoDia(plano, tudo, quarta).semanaCompleta).toBe(true)
  })

  test('em dia de descanso, sugere o próximo sem dizer que é hoje', () => {
    const terca = new Date(2026, 11, 15, 10)
    expect(proximoDia(plano, [registro(id(0), new Date(2026, 11, 14))], terca)).toEqual({ id: id(1), ehHoje: false, semanaCompleta: false })
  })

  test('força em dias seguidos com os mesmos músculos gera aviso; cardio não', () => {
    const ontem = new Date(2026, 11, 15, 18)
    expect(forcaSeguida(plano, [registro(id(0), ontem)], id(1), quarta)).toBe(true)
    expect(forcaSeguida(plano, [], id(1), quarta)).toBe(false)
    expect(forcaSeguida(plano, [{ ...registro(id(0), ontem), tipo: 'cardio' }], id(1), quarta)).toBe(false)
    expect(forcaSeguida(plano, [{ ...registro(id(0), ontem), tipo: 'leve' }], id(1), quarta)).toBe(false)
    expect(forcaSeguida(plano, [registro(id(0), new Date(2026, 11, 14))], id(1), quarta)).toBe(false)
  })

  test('registros antigos só com a posição do dia ainda contam', () => {
    const antigo = { data: quarta.toISOString(), diaIndice: 1, nomeDia: '', duracaoSeg: 1, feitas: [] }
    expect(proximoDia(plano, [antigo], quarta)).toEqual({ id: id(0), ehHoje: false, semanaCompleta: false })
  })

  test('superior depois de inferior não gera aviso', () => {
    const dividido = montarPlano({ ...perfil, diasPorSemana: 4 }, EXERCICIOS, quarta)
    const sup = dividido.dias.find((d) => d.foco === 'superior')!.id
    const inf = dividido.dias.find((d) => d.foco === 'inferior')!.id
    const ontem = new Date(2026, 11, 15, 18)
    expect(forcaSeguida(dividido, [registro(inf, ontem)], sup, quarta)).toBe(false)
    expect(forcaSeguida(dividido, [registro(sup, ontem)], sup, quarta)).toBe(true)
  })

  test('dia de cardio sem HIIT é só marcado como feito', () => {
    const seis = montarPlano({ ...perfil, nivel: 'iniciante', diasPorSemana: 6 }, EXERCICIOS, quarta)
    const cardio = seis.dias.find((d) => d.tipo === 'cardio' && !d.hiit)!
    const r = registroCardio(seis, cardio.id, quarta.getTime())
    expect(r).toMatchObject({ tipo: 'cardio', diaId: cardio.id, feitas: [] })
  })
})
