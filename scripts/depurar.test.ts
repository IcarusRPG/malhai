// Mostra um plano no console para depurar: DEP='{"nivel":"iniciante",...}'
import { writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { CATALOGO_REGRAS } from '../src/exercicios'
import { montarPlano, triar } from '../src/treino/regras'
import type { Perfil } from '../src/treino/tipos'
test.skipIf(!process.env.DEP)('depurar', () => {
  const pf: Perfil = { nome: 'T', nascimento: '1990-01-01', alturaCm: 170, pesoKg: 70, objetivo: 'ganhar-massa', nivel: 'intermediario', local: 'academia',
    equipamentos: [], diasPorSemana: 3, minutosPorTreino: 45, cardioMinutosSemana: 0, cardioOnde: [], triagem: triar({ dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false }, new Date()),
    ...JSON.parse(process.env.DEP!) }
  const p = montarPlano(pf, CATALOGO_REGRAS, new Date(2026, 11, 16))
  const out: string[] = [`${p.tipo} ${JSON.stringify(p.avisos)} ${p.avisoRepeticao}`]
  for (const d of p.dias) out.push([d.nome, d.minutosEstimados, d.itens.map((i) => `${i.exercicioId}×${i.series}`).join(', '), d.hiit?.exercicioId ?? ''].join(" | "))
  writeFileSync(process.env.DEP_SAIDA ?? "shots/depurar.txt", out.join("\n"))
})
