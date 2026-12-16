import { describe, expect, test } from 'vitest'
import type { ExercicioBase } from '../boneco/tipos'
import { CATALOGO_REGRAS, EXERCICIOS as TODOS, PRIMEIROS_DEZ } from '../exercicios'

/** Catálogo menor (os 10 primeiros), para conferir que as regras também funcionam com pouca variedade. */
const EXERCICIOS = TODOS.filter((e) => PRIMEIROS_DEZ.includes(e.id))
import { DIA_LEVE, DIAS_DA_SEMANA, FORCA, HIIT, TEMPO, VERSAO_TRIAGEM } from './config'
import {
  alternativasPara, avaliar, triar, duracaoDia, exerciciosPermitidos, FALTA_GRUPO, GRUPOS_DO_FOCO, GRUPOS_OBRIGATORIOS, idadeEm,
  montarPlano, poolDoPerfil, prescricao, sugerirVersao, vizinhos,
} from './regras'
import type { EquipamentoDisponivel, Local, Nivel, Objetivo, Perfil, Plano } from './tipos'

const HOJE = new Date(2026, 11, 16)
const SEM_RISCO = { dorPeito: false, cardiaco: false, lesao: false, gravidez: false, outroMotivo: false }

function perfil(extra: Partial<Perfil> = {}): Perfil {
  return {
    nome: 'Teste', nascimento: '1995-05-10', alturaCm: 170, pesoKg: 70,
    objetivo: 'ganhar-massa', nivel: 'intermediario', local: 'academia',
    equipamentos: ['barra', 'banco', 'halteres', 'esteira', 'polia'],
    diasPorSemana: 3, minutosPorTreino: 45, cardioMinutosSemana: 0, cardioOnde: [],
    triagem: triar(SEM_RISCO, HOJE), ...extra,
  }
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
    const p = perfil({ triagem: triar({ ...SEM_RISCO, [chave]: true }, HOJE) })
    expect(p.triagem).toEqual({ liberado: false, data: '2026-12-16', versao: VERSAO_TRIAGEM })
    expect(avaliar(p, HOJE)).toEqual({ liberado: false, motivo: 'saude' })
    expect(() => montarPlano(p, EXERCICIOS, HOJE)).toThrow()
  })
})

// ---------- Todas as combinações ----------

const OBJETIVOS: Objetivo[] = ['perder-gordura', 'ganhar-massa', 'definir', 'forca', 'condicionamento', 'saude']
const NIVEIS: Nivel[] = ['iniciante', 'intermediario', 'avancado']
const LOCAIS: Local[] = ['academia', 'casa', 'ar-livre']
const EQUIPAMENTOS: EquipamentoDisponivel[] = ['barra', 'banco', 'halteres', 'esteira', 'polia']
const CONJUNTOS_EQUIP = Array.from({ length: 1 << EQUIPAMENTOS.length }, (_, m) => EQUIPAMENTOS.filter((_, i) => m & (1 << i)))
const DIAS = [2, 3, 4, 5, 6]
const MINUTOS = [20, 30, 45, 60, 75]

/** Confere um plano e devolve a lista de problemas (vazia se está tudo certo). */
function problemas(pl: Plano, pf: Perfil, catalogo: ExercicioBase[]): string[] {
  const erros: string[] = []
  const ex = (id: string) => catalogo.find((e) => e.id === id)!
  const pool = poolDoPerfil(pf, catalogo)
  const unilaterais = new Set(catalogo.filter((e) => e.unilateral).map((e) => e.id))
  const forca = pl.dias.filter((d) => d.tipo === 'forca')
  const nivel = pf.nivel

  // Dias da semana
  if (pl.dias.length !== pf.diasPorSemana) erros.push('quantidade de dias')
  const esperado = DIAS_DA_SEMANA[pf.diasPorSemana]
  if (pl.dias.map((d) => d.diaSemana).join() !== esperado.join()) erros.push('dias da semana')

  // Limite de força
  if (forca.length > FORCA.maxDias[nivel]) erros.push(`força: ${forca.length} dias`)
  if (!forca.length) erros.push('nenhum dia de força')
  if (nivel === 'iniciante' && forca.some((a) => forca.some((b) => a !== b && vizinhos(a.diaSemana, b.diaSemana)))) {
    erros.push('iniciante com força em dias seguidos')
  }
  // Mesmo grupo principal não aparece em dias de força seguidos
  for (const a of forca) for (const b of forca) {
    if (a === b || !vizinhos(a.diaSemana, b.diaSemana)) continue
    const ga = new Set(a.itens.map((i) => ex(i.exercicioId).grupo))
    if (b.itens.some((i) => ga.has(ex(i.exercicioId).grupo))) erros.push(`grupo repetido em ${a.nome} e ${b.nome}`)
  }
  // Divisão
  const dividido = forca.some((d) => d.foco !== 'corpo-inteiro')
  if (dividido && forca.length < FORCA.diasParaDividir) erros.push('dividiu com poucos dias')
  if (!dividido && forca.length >= FORCA.diasParaDividir) erros.push('corpo inteiro com 4 ou mais dias')

  // Equilíbrio: cada grupo obrigatório na semana, ou aviso. Costas não conta rosca.
  for (const g of GRUPOS_OBRIGATORIOS) {
    const temNoPool = pool.some((e) => e.grupo === g)
    const naSemana = forca.some((d) => d.itens.some((i) => ex(i.exercicioId).grupo === g))
    if (temNoPool && !naSemana) erros.push(`falta ${g} sem motivo`)
    if (!temNoPool && !pl.avisos.includes(FALTA_GRUPO[g])) erros.push(`falta ${g} sem aviso`)
  }

  // HIIT
  const comHiit = pl.dias.filter((d) => d.hiit)
  const p = prescricao(pf.objetivo, nivel)
  if (!p.hiit && comHiit.length) erros.push('HIIT sem o objetivo pedir')
  if (comHiit.length > HIIT.maxPorSemana[nivel]) erros.push(`HIIT ${comHiit.length} vezes`)
  if (comHiit.some((a) => comHiit.some((b) => a !== b && vizinhos(a.diaSemana, b.diaSemana)))) erros.push('HIIT em dias seguidos')
  for (const d of comHiit) {
    const e = ex(d.hiit!.exercicioId)
    if (e.grupo !== 'cardio') erros.push('HIIT com exercício que não é cardio')
    if (nivel === 'iniciante' && e.impacto !== 'baixo') erros.push('iniciante com HIIT com salto')
    if (e.impacto === 'alto' && pool.some((x) => x.impacto === 'baixo' && x.grupo === 'cardio' && !x.equipamento.length) && !d.hiit!.exercicioSemSalto) {
      erros.push('HIIT sem opção sem saltos')
    }
  }

  // Iniciante nunca recebe flexão completa
  if (nivel === 'iniciante' && forca.some((d) => d.itens.some((i) => i.exercicioId === 'flexao'))) erros.push('iniciante com flexão completa')

  // Peso do corpo com faixa própria
  for (const d of forca) for (const i of d.itens) {
    const e = ex(i.exercicioId)
    const corpo = e.equipamento.length === 0 && e.medida === 'repeticoes'
    if (corpo && !i.pesoDoCorpo) erros.push(`${e.id} sem faixa de peso do corpo`)
    if (!corpo && i.pesoDoCorpo) erros.push(`${e.id} marcado como peso do corpo`)
  }

  // Treinos do mesmo tipo não podem ser iguais só com a ordem trocada (quando há exercícios suficientes)
  for (const a of forca) for (const b of forca) {
    if (a === b || a.foco !== b.foco || a.diaSemana > b.diaSemana) continue
    const disponiveis = GRUPOS_DO_FOCO[a.foco as 'superior'].flatMap((g) => pool.filter((e) => e.grupo === g)).length
    const ia = a.itens.map((i) => i.exercicioId)
    const ib = b.itens.map((i) => i.exercicioId)
    const iguais = ia.length === ib.length && ia.every((x) => ib.includes(x))
    if (iguais && disponiveis > Math.max(ia.length, ib.length)) erros.push(`${a.nome} e ${b.nome} iguais`)
  }

  // Tempo: o mostrado bate com o calculado e cabe no escolhido
  for (const d of pl.dias) {
    const calculado = d.tipo === 'leve' && !d.hiit
      ? Math.min(DIA_LEVE.minutos, pf.minutosPorTreino)
      : Math.ceil(duracaoDia(d.itens, d.hiit, d.aquecimento, unilaterais) / 60)
    if (d.minutosEstimados !== calculado) erros.push(`${d.nome}: tempo mostrado ${d.minutosEstimados}, calculado ${calculado}`)
    if (d.minutosEstimados > pf.minutosPorTreino) erros.push(`${d.nome}: ${d.minutosEstimados} min passa de ${pf.minutosPorTreino}`)
    if (d.tipo === 'forca' && d.aquecimento !== TEMPO.aquecimentoMinutos) erros.push('sem aquecimento')
    if (d.tipo === 'forca' && !d.itens.length) erros.push(`${d.nome} vazio`)
  }
  const mins = forca.map((d) => d.minutosEstimados)
  const [menor, maior] = [Math.min(...mins), Math.max(...mins)]
  const faixa = menor === maior ? `${menor}` : `${menor} a ${maior}`
  if (!pl.textoTempo.includes(`cerca de ${faixa} minutos`)) erros.push(`texto de tempo "${pl.textoTempo}" não bate com ${faixa}`)
  const curto = maior <= pf.minutosPorTreino * TEMPO.fracaoParaAvisar
  if (curto !== pl.textoTempo.includes('Você não precisa usar')) erros.push('texto de tempo curto errado')
  if (/para caber em/.test(pl.motivo)) erros.push('motivo fala em caber no tempo')

  // Dias leves explicados
  const leves = pl.dias.filter((d) => d.tipo === 'leve').length
  if (leves > 0 && !pl.textoDias?.includes(`São ${forca.length} de força e ${leves}`)) erros.push('sem explicação dos dias leves')

  // Nunca sugere carga em quilos
  if (/\bkg\b|quilo/i.test(JSON.stringify(pl))) erros.push('fala em quilos')
  return erros
}

function todasAsCombinacoes(catalogo: ExercicioBase[]) {
  const falhas: string[] = []
  let total = 0
  for (const objetivo of OBJETIVOS) for (const nivel of NIVEIS) for (const local of LOCAIS)
    for (const equipamentos of CONJUNTOS_EQUIP) for (const diasPorSemana of DIAS) for (const minutosPorTreino of MINUTOS) {
      const pf = perfil({ objetivo, nivel, local, equipamentos, diasPorSemana, minutosPorTreino })
      const erros = problemas(montarPlano(pf, catalogo, HOJE), pf, catalogo)
      total++
      if (erros.length && falhas.length < 15) falhas.push(`${objetivo}/${nivel}/${local}/[${equipamentos}]/${diasPorSemana}d/${minutosPorTreino}min: ${erros.join('; ')}`)
    }
  return { falhas, total }
}

describe('todas as combinações de objetivo, nível, local, equipamento, dias e minutos', () => {
  test('com os 20 exercícios', () => {
    const { falhas, total } = todasAsCombinacoes(CATALOGO_REGRAS)
    expect(total).toBe(6 * 3 * 3 * 32 * 5 * 5)
    expect(falhas).toEqual([])
  }, 120_000)
  test('só com os 10 primeiros exercícios', () => {
    const { falhas } = todasAsCombinacoes(EXERCICIOS)
    expect(falhas).toEqual([])
  }, 120_000)
})

// ---------- Casos específicos ----------

describe('regras específicas', () => {
  test('6 dias para iniciante: 3 de força e 3 leves, com a explicação', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', objetivo: 'perder-gordura', diasPorSemana: 6, minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    expect(pl.dias.filter((d) => d.tipo === 'forca')).toHaveLength(3)
    expect(pl.textoDias).toBe('Você escolheu 6 dias. São 3 de força e 3 mais leves, porque o descanso faz parte do treino.')
    expect(pl.textoTempo).toMatch(/Você não precisa usar os 60 para começar bem\.$/)
  })

  test('rosca direta não conta como costas', () => {
    // Com só barra e halteres, para iniciante: não há costas (remada curvada é intermediária). A rosca não pode esconder a falta.
    const pl = montarPlano(perfil({ nivel: 'iniciante', equipamentos: ['barra'] }), EXERCICIOS, HOJE)
    expect(pl.avisos).toContain(FALTA_GRUPO.puxar)
  })

  test('iniciante recebe a versão mais fácil da flexão', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', equipamentos: [] }), CATALOGO_REGRAS, HOJE)
    const ids = pl.dias.flatMap((d) => d.itens.map((i) => i.exercicioId))
    expect(ids).toContain('flexao-parede')
    expect(ids).not.toContain('flexao')
    expect(ids).not.toContain('flexao-joelhos')
  })

  test('peso do corpo usa 5 a 10 repetições para iniciante', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', equipamentos: [], objetivo: 'perder-gordura' }), CATALOGO_REGRAS, HOJE)
    const item = pl.dias.flatMap((d) => d.itens).find((i) => i.exercicioId === 'flexao-parede')!
    expect(item.repeticoes).toEqual([5, 10])
    expect(item.pesoDoCorpo).toBe(true)
  })

  test('HIIT com salto sempre oferece a opção sem saltos', () => {
    const pl = montarPlano(perfil({ nivel: 'avancado', objetivo: 'condicionamento', diasPorSemana: 5, minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    const blocos = pl.dias.filter((d) => d.hiit).map((d) => d.hiit!)
    expect(blocos.length).toBeGreaterThan(0)
    for (const b of blocos) {
      expect(b.exercicioId).toBe('polichinelo')
      expect(b.exercicioSemSalto).toBeDefined()
    }
  })

  test('iniciante sem versão sem saltos não recebe HIIT, e o plano avisa', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', objetivo: 'perder-gordura', diasPorSemana: 4 }), EXERCICIOS, HOJE)
    expect(pl.dias.some((d) => d.hiit)).toBe(false)
    expect(pl.avisos.some((a) => a.includes('sem saltos'))).toBe(true)
  })

  test('progressão: fácil sobe, difícil desce, adequado mantém', () => {
    const [parede, joelhos, completa] = ['flexao-parede', 'flexao-joelhos', 'flexao'].map((id) => CATALOGO_REGRAS.find((e) => e.id === id)!)
    expect(sugerirVersao(parede, 'facil', CATALOGO_REGRAS).exercicio.id).toBe('flexao-joelhos')
    expect(sugerirVersao(joelhos, 'dificil', CATALOGO_REGRAS).exercicio.id).toBe('flexao-parede')
    expect(sugerirVersao(joelhos, 'adequado', CATALOGO_REGRAS).exercicio.id).toBe('flexao-joelhos')
    expect(sugerirVersao(completa, 'facil', CATALOGO_REGRAS).exercicio.id).toBe('flexao')
    expect(sugerirVersao(parede, 'dificil', CATALOGO_REGRAS).texto).toMatch(/faria só mais 2/)
  })

  test('cardio vira uma orientação com os minutos e o local', () => {
    const pl = montarPlano(perfil({ cardioMinutosSemana: 90, cardioOnde: ['bicicleta', 'parque'] }), EXERCICIOS, HOJE)
    expect(pl.cardio).toContain('90 minutos')
    expect(pl.cardio).toContain('de bicicleta')
  })

  test('alternativas respeitam equipamento, nível e medida', () => {
    const p = perfil({ local: 'casa', equipamentos: [] })
    for (const e of alternativasPara('afundo', p, CATALOGO_REGRAS, ['afundo'])) {
      expect(e.equipamento).toEqual([])
      expect(e.medida).toBe('repeticoes')
    }
  })

  test('só entram exercícios permitidos', () => {
    const pf = perfil({ nivel: 'iniciante', equipamentos: ['halteres'] })
    const permitidos = new Set(exerciciosPermitidos(pf, CATALOGO_REGRAS).map((e) => e.id))
    const pl = montarPlano(pf, CATALOGO_REGRAS, HOJE)
    for (const d of pl.dias) for (const i of d.itens) expect(permitidos.has(i.exercicioId)).toBe(true)
  })
})
