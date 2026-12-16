import { describe, expect, test } from 'vitest'
import { EXERCICIOS } from '../exercicios'
import { montarPlano } from './regras'
import { concluirSerie, novaSessao, registroDe, sessaoTerminou, trocarExercicio } from './sessao'
import { proximoDia } from './semana'
import type { Perfil } from './tipos'

const perfil: Perfil = {
  nome: 'Teste', nascimento: '1990-01-01', alturaCm: 175, pesoKg: 80, objetivo: 'ganhar-massa', nivel: 'intermediario',
  local: 'academia', equipamentos: ['barra', 'banco', 'halteres', 'esteira'], diasPorSemana: 3, minutosPorTreino: 45,
  cardioMinutosSemana: 0, cardioOnde: [],
  saude: { dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false },
}
const plano = montarPlano(perfil, EXERCICIOS, new Date(2026, 11, 16))

describe('sessão de treino', () => {
  test('percorre todas as séries, com descanso entre elas e sem descanso no fim', () => {
    let s = novaSessao(plano, 0, 0)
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
    const r = registroDe(s, 'Treino A', t)
    expect(r.duracaoSeg).toBe(t / 1000)
  })

  test('a sessão sobrevive a salvar e ler de novo (recarregar a página)', () => {
    let s = novaSessao(plano, 1, 1000)
    s = concluirSerie(s, { repeticoes: 8, cargaKg: 30 }, 5000)
    const lida = JSON.parse(JSON.stringify(s))
    expect(lida).toEqual(s)
    expect(lida.serieAtual).toBe(2)
  })

  test('trocar exercício mantém as séries e muda só o atual', () => {
    const s = novaSessao(plano, 0, 0)
    const t = trocarExercicio(s, 'afundo')
    expect(t.itens[0].exercicioId).toBe('afundo')
    expect(t.itens[0].series).toBe(s.itens[0].series)
    expect(t.itens.slice(1)).toEqual(s.itens.slice(1))
  })

  test('o treino de hoje é o primeiro ainda não feito na semana', () => {
    const hoje = new Date(2026, 11, 16)
    expect(proximoDia(plano, [], hoje)).toEqual({ indice: 0, semanaCompleta: false })
    const feito = { data: hoje.toISOString(), diaIndice: 0, nomeDia: 'Treino A', duracaoSeg: 100, feitas: [] }
    expect(proximoDia(plano, [feito], hoje).indice).toBe(1)
    const semanaPassada = { ...feito, data: new Date(2026, 11, 7).toISOString() }
    expect(proximoDia(plano, [semanaPassada], hoje).indice).toBe(0)
  })
})
