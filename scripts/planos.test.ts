// Gera os planos de exemplo em Markdown (não faz parte do npm test). Rode com SAIDA=arquivo.md.
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { EQUIPAMENTO_ACADEMIA } from '../src/catalogo'
import { CATALOGO_REGRAS } from '../src/exercicios'
import { NOMES_DIAS } from '../src/treino/config'
import { AVISO_REPETICAO, montarPlano } from '../src/treino/regras'
import type { Perfil } from '../src/treino/tipos'

const base = { nome: 'Exemplo', nascimento: '1990-01-01', alturaCm: 170, pesoKg: 70, objetivo: 'ganhar-massa' as const, cardioMinutosSemana: 0, cardioOnde: [], triagem: { liberado: true, data: '2026-12-17', versao: 1 } }
const ACADEMIA = EQUIPAMENTO_ACADEMIA
const CASOS: [string, Perfil][] = [
  ['1. Iniciante, academia completa, 3 dias, 45 minutos', { ...base, nivel: 'iniciante', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 3, minutosPorTreino: 45 }],
  ['2. Iniciante, academia completa, 6 dias, 60 minutos', { ...base, nivel: 'iniciante', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 6, minutosPorTreino: 60 }],
  ['3. Iniciante, casa sem equipamento, 3 dias, 30 minutos', { ...base, nivel: 'iniciante', local: 'casa', equipamentos: [], diasPorSemana: 3, minutosPorTreino: 30 }],
  ['4. Intermediário, academia, 4 dias, 60 minutos', { ...base, nivel: 'intermediario', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 4, minutosPorTreino: 60 }],
  ['5. Avançado, academia, 5 dias, 60 minutos', { ...base, nivel: 'avancado', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 5, minutosPorTreino: 60 }],
]
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1)
const PADRAO: Record<string, string> = { joelho: 'joelho', quadril: 'quadril', empurrar: 'empurrar', puxar: 'puxar', core: 'core', bracos: 'braços', panturrilha: 'panturrilha', cardio: 'cardio' }

function planoEmMarkdown(pf: Perfil) {
  const ex = (id: string) => CATALOGO_REGRAS.find((x) => x.id === id)!
  const p = montarPlano(pf, CATALOGO_REGRAS, new Date(2026, 11, 17))
  const l: string[] = []
  l.push(`> ${p.motivo}`, '>', ...(p.textoDias ? [`> ${p.textoDias}`, '>'] : []), `> ${p.textoTempo}`, '')
  for (const a of p.avisos) l.push(`- Aviso: ${a}`)
  if (p.avisoRepeticao) l.push(`- Aviso: ${AVISO_REPETICAO}`)
  if (p.avisos.length || p.avisoRepeticao) l.push('')
  l.push('| Dia | Treino | Exercícios | Min |', '|---|---|---|---|')
  for (const d of p.dias) {
    const itens = d.itens.map((i) => {
      const e = ex(i.exercicioId)
      const tag = `*${PADRAO[e.padrao] ?? e.padrao}${e.papel === 'complementar' ? ', compl.' : ''}*`
      return `${e.nome} (${tag}): ${i.series} × ${i.segundos ? `${i.segundos} s` : `${i.repeticoes![0]}–${i.repeticoes![1]}`}${i.pesoDoCorpo ? ' (peso do corpo)' : ''}, descanso ${i.descanso} s`
    })
    if (d.hiit) itens.push(`HIIT ${ex(d.hiit.exercicioId).nome}: ${d.hiit.rodadas} × ${d.hiit.esforco} s / ${d.hiit.descanso} s`)
    if (d.tipo === 'cardio' && !d.hiit) itens.push(d.atividade!)
    if (d.caminhadaOpcional) itens.push(`Caminhada opcional de ${d.caminhadaOpcional} min no fim`)
    const aq = d.aquecimento ? `Aquecimento ${d.aquecimento} min<br>` : ''
    l.push(`| ${maiuscula(NOMES_DIAS[d.diaSemana])} | ${d.nome} | ${aq}${itens.join('<br>')} | ${d.minutosEstimados} |`)
  }
  return l.join('\n')
}

test.skipIf(!process.env.SAIDA)('planos', () => {
  const out = ['# Malhaí, rodada 4, etapa 1: os 5 planos', '',
    `Gerados pelas regras novas em 17/12/2026, com o objetivo "ganhar massa" e os ${CATALOGO_REGRAS.length} exercícios que o gerador usa.`,
    'Ao lado de cada exercício: o padrão de movimento e, se for o caso, "compl." (complementar).', '']
  for (const [titulo, pf] of CASOS) out.push(`## ${titulo}`, '', planoEmMarkdown(pf), '')
  writeFileSync(process.env.SAIDA!, out.join('\n'))
})
