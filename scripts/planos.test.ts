// Gera os 4 planos de exemplo da etapa 1 em Markdown (não faz parte do npm test).
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import type { ExercicioBase } from '../src/boneco/tipos'
import { CATALOGO_REGRAS, EXERCICIOS } from '../src/exercicios'
import { NOMES_DIAS } from '../src/treino/config'
import { montarPlano } from '../src/treino/regras'
import type { Perfil } from '../src/treino/tipos'

const base = { nome: 'Exemplo', nascimento: '1990-01-01', alturaCm: 170, pesoKg: 70, cardioMinutosSemana: 0, cardioOnde: [], saude: { dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false } }
const ACADEMIA = ['barra', 'banco', 'halteres', 'esteira', 'polia'] as Perfil['equipamentos']
const CASOS: [string, Perfil][] = [
  ['1. Iniciante, perder gordura, academia, 6 dias, 60 minutos', { ...base, nivel: 'iniciante', objetivo: 'perder-gordura', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 6, minutosPorTreino: 60 }],
  ['2. Iniciante, saúde, casa sem equipamento, 3 dias, 20 minutos', { ...base, nivel: 'iniciante', objetivo: 'saude', local: 'casa', equipamentos: [], diasPorSemana: 3, minutosPorTreino: 20 }],
  ['3. Intermediário, ganhar massa, academia, 5 dias, 60 minutos', { ...base, nivel: 'intermediario', objetivo: 'ganhar-massa', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 5, minutosPorTreino: 60 }],
  ['4. Avançado, força, academia, 4 dias, 75 minutos', { ...base, nivel: 'avancado', objetivo: 'forca', local: 'academia', equipamentos: ACADEMIA, diasPorSemana: 4, minutosPorTreino: 75 }],
]
const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1)

function plano(pf: Perfil, cat: ExercicioBase[]) {
  const nome = (id: string) => {
    const e = cat.find((x) => x.id === id)!
    return e.semAnimacao ? `${e.nome} *(sem animação)*` : e.nome
  }
  const p = montarPlano(pf, cat, new Date(2026, 11, 16))
  const l: string[] = []
  l.push(`> ${p.motivo}`, '>', ...(p.textoDias ? [`> ${p.textoDias}`, '>'] : []), `> ${p.textoTempo}`, '')
  for (const a of p.avisos) l.push(`- ⚠️ ${a}`)
  if (p.avisos.length) l.push('')
  l.push('| Dia | Treino | Exercícios | Min |', '|---|---|---|---|')
  for (const d of p.dias) {
    const itens = d.itens.map((i) => `${nome(i.exercicioId)}: ${i.series} × ${i.segundos ? `${i.segundos} s` : `${i.repeticoes![0]}–${i.repeticoes![1]}`}${i.pesoDoCorpo ? ' (peso do corpo)' : ''}, descanso ${i.descanso} s`)
    if (d.hiit) itens.push(`HIIT ${nome(d.hiit.exercicioId)}: ${d.hiit.rodadas} × ${d.hiit.esforco} s / ${d.hiit.descanso} s${d.hiit.exercicioSemSalto ? ` (sem saltos: ${nome(d.hiit.exercicioSemSalto)})` : ''}`)
    if (d.tipo === 'leve' && !d.hiit) itens.push(d.atividade!)
    const aq = d.aquecimento ? `Aquecimento ${d.aquecimento} min<br>` : ''
    l.push(`| ${maiuscula(NOMES_DIAS[d.diaSemana])} | ${d.nome} | ${aq}${itens.join('<br>')} | ${d.minutosEstimados} |`)
  }
  return l.join('\n')
}

test('planos', () => {
  const out = ['# Malhaí — Etapa 1: os 4 planos de exemplo', '',
    'Gerados pelas regras novas em 16/12/2026. Cada plano aparece duas vezes:',
    '**com os 20 exercícios** (os 10 de hoje + os 10 cadastrados sem animação, que entram só nos testes) e',
    '**como o app publicado mostra hoje**, só com os 10 exercícios que têm animação.', '']
  for (const [titulo, pf] of CASOS) {
    out.push(`## ${titulo}`, '', '### Com os 20 exercícios', '', plano(pf, CATALOGO_REGRAS), '', '### No app publicado (10 exercícios)', '', plano(pf, EXERCICIOS), '')
  }
  writeFileSync(process.env.SAIDA!, out.join('\n'))
})
