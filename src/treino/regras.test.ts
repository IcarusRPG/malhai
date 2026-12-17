import { describe, expect, test } from 'vitest'
import type { ExercicioBase, Padrao } from '../boneco/tipos'
import { CATALOGO_REGRAS, EXERCICIOS as TODOS, PRIMEIROS_DEZ } from '../exercicios'

/** Catálogo menor (os 10 primeiros), para conferir que as regras também funcionam com pouca variedade. */
const EXERCICIOS = TODOS.filter((e) => PRIMEIROS_DEZ.includes(e.id))
import { DIA_CARDIO, DIAS_DA_SEMANA, FORCA, HIIT, TEMPO, VERSAO_TRIAGEM } from './config'
import {
  alternativasPara, avaliar, duracaoDia, exerciciosPermitidos, FALTA_GRUPO, idadeEm, montarPlano, PADROES_DA_SEMANA, PADROES_PRINCIPAIS,
  poolDoPerfil, prescricao, SEM_TEMPO_CORE, sugerirVersao, triar, vizinhos,
} from './regras'
import { encaixe, recomendar, TIPOS } from './tiposTreino'
import type { EquipamentoDisponivel, Nivel, Objetivo, Perfil, Plano, TipoTreino } from './tipos'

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
const EQUIPAMENTOS: EquipamentoDisponivel[] = ['barra', 'banco', 'halteres', 'polia', 'maquina', 'kettlebell', 'barra-fixa']
const CONJUNTOS_EQUIP = Array.from({ length: 1 << EQUIPAMENTOS.length }, (_, m) => EQUIPAMENTOS.filter((_, i) => m & (1 << i)))
const DIAS = [2, 3, 4, 5, 6]
const MINUTOS = [20, 30, 45, 60, 75]

/** Confere um plano e devolve a lista de problemas (vazia se está tudo certo). */
function problemas(pl: Plano, pf: Perfil, catalogo: ExercicioBase[]): string[] {
  const erros: string[] = []
  const pool = poolDoPerfil(pf, catalogo)
  const ex = (id: string) => pool.find((e) => e.id === id)!
  const unilaterais = new Set(catalogo.filter((e) => e.unilateral).map((e) => e.id))
  const forca = pl.dias.filter((d) => d.tipo === 'forca')
  const nivel = pf.nivel
  const padroesDoDia = (d: Plano['dias'][number]) => d.itens.map((i) => ex(i.exercicioId).padrao)
  const noPool = (padrao: string) => pool.some((e) => e.padrao === padrao)

  // Todo exercício do plano é permitido para o perfil.
  for (const d of pl.dias) for (const i of d.itens) if (!ex(i.exercicioId)) erros.push(`${i.exercicioId} fora do permitido`)
  if (erros.length) return erros

  // Dias da semana, cada um com id fixo.
  if (pl.dias.length !== pf.diasPorSemana) erros.push('quantidade de dias')
  if (pl.dias.map((d) => d.diaSemana).join() !== DIAS_DA_SEMANA[pf.diasPorSemana].join()) erros.push('dias da semana')
  if (new Set(pl.dias.map((d) => d.id)).size !== pl.dias.length) erros.push('id de dia repetido')
  if (pl.origem !== 'malhai') erros.push('origem')

  // Limite de força
  const limite = pl.tipo === 'abc' && nivel === 'avancado' ? FORCA.maxDiasAbcDuasVezes : FORCA.maxDias[nivel]
  if (forca.length > limite) erros.push(`força: ${forca.length} dias`)
  if (!forca.length) erros.push('nenhum dia de força')
  if (nivel === 'iniciante' && !pl.tipo!.startsWith('corpo-inteiro')) erros.push(`iniciante com ${pl.tipo}`)
  const corpoInteiro = forca.filter((d) => d.foco === 'corpo-inteiro')
  if (corpoInteiro.some((a) => forca.some((b) => a !== b && vizinhos(a.diaSemana, b.diaSemana)))) erros.push('corpo inteiro em dias seguidos')

  // Semana: joelho, quadril, empurrar, puxar e core aparecem, ou a falta é avisada.
  for (const padrao of PADROES_DA_SEMANA) {
    const naSemana = forca.some((d) => padroesDoDia(d).includes(padrao))
    if (noPool(padrao) && !naSemana && !(padrao === 'core' && pl.avisos.includes(SEM_TEMPO_CORE(pf.minutosPorTreino)))) erros.push(`falta ${padrao} sem motivo`)
    if (!noPool(padrao) && !pl.avisos.includes(FALTA_GRUPO[padrao])) erros.push(`falta ${padrao} sem aviso`)
  }

  // Cada dia tem o que o define (quando o pool permite e o tempo dá para pelo menos 4 exercícios).
  for (const d of forca) {
    const ps = padroesDoDia(d)
    const exigidos: readonly Padrao[] = d.foco === 'superior' ? ['empurrar', 'puxar'] : d.foco === 'inferior' || d.foco === 'pernas' ? ['joelho', 'quadril']
      : d.foco === 'corpo-inteiro' && d.itens.length >= 4 ? PADROES_PRINCIPAIS : []
    for (const p of exigidos) if (noPool(p) && !ps.includes(p)) erros.push(`${d.nome} sem ${p}`)
    // Dois principais do mesmo padrão só depois dos outros padrões do dia.
    if (d.foco === 'corpo-inteiro' || d.foco === 'superior' || d.foco === 'inferior') {
      const principais = d.itens.map((i) => ex(i.exercicioId)).filter((e) => e.papel === 'principal')
      const repetidos = [...new Set(principais.map((e) => e.padrao))].filter((p) => principais.filter((e) => e.padrao === p).length > 1)
      const doDia: readonly Padrao[] = d.foco === 'corpo-inteiro' ? PADROES_PRINCIPAIS : d.foco === 'superior' ? ['empurrar', 'puxar'] : ['joelho', 'quadril']
      if (repetidos.length && doDia.some((p) => noPool(p) && !ps.includes(p))) erros.push(`${d.nome}: dois principais de ${repetidos} antes dos outros padrões`)
    }
  }

  // Com 3 dias de corpo inteiro, peito em pelo menos 2 (se houver exercício de peito e todos os dias tiverem empurrar).
  if (corpoInteiro.length === 3 && pool.some((e) => e.padrao === 'empurrar' && e.regiao === 'Peito' && e.papel === 'principal') &&
    corpoInteiro.every((d) => padroesDoDia(d).includes('empurrar'))) {
    const comPeito = corpoInteiro.filter((d) => d.itens.some((i) => ex(i.exercicioId).regiao === 'Peito')).length
    if (comPeito < 2) erros.push(`peito em ${comPeito} de 3 dias`)
  }

  // Um principal não se repete em dias seguidos de força se havia outro compatível.
  for (const a of forca) for (const b of forca) {
    if (a.diaSemana >= b.diaSemana || !vizinhos(a.diaSemana, b.diaSemana)) continue
    for (const i of b.itens) {
      const e = ex(i.exercicioId)
      if (e.papel !== 'principal' || !a.itens.some((x) => x.exercicioId === e.id)) continue
      const outro = pool.some((o) => o.padrao === e.padrao && o.papel === 'principal' && o.id !== e.id &&
        !a.itens.some((x) => x.exercicioId === o.id) && !b.itens.some((x) => x.exercicioId === o.id))
      if (outro) erros.push(`${e.id} em ${a.nome} e ${b.nome}, dias seguidos`)
    }
  }

  // HIIT
  const comHiit = pl.dias.filter((d) => d.hiit)
  const p = prescricao(pf.objetivo, nivel)
  if (!p.hiit && comHiit.length) erros.push('HIIT sem o objetivo pedir')
  if (comHiit.length > HIIT.maxPorSemana[nivel]) erros.push(`HIIT ${comHiit.length} vezes`)
  if (comHiit.some((a) => comHiit.some((b) => a !== b && vizinhos(a.diaSemana, b.diaSemana)))) erros.push('HIIT em dias seguidos')
  for (const d of comHiit) {
    const e = catalogo.find((x) => x.id === d.hiit!.exercicioId)!
    if (e.grupo !== 'cardio') erros.push('HIIT com exercício que não é cardio')
    if (nivel === 'iniciante' && e.impacto !== 'baixo') erros.push('iniciante com HIIT com salto')
  }

  // Iniciante nunca recebe flexão completa.
  if (nivel === 'iniciante' && forca.some((d) => d.itens.some((i) => i.exercicioId === 'flexao'))) erros.push('iniciante com flexão completa')

  // Peso do corpo sai da resistência, não da lista de equipamentos.
  for (const d of forca) for (const i of d.itens) {
    const e = ex(i.exercicioId)
    const corpo = e.resistencia === 'corpo' && e.medida === 'repeticoes' && e.grupo !== 'cardio'
    if (corpo !== !!i.pesoDoCorpo) erros.push(`${e.id}: peso do corpo errado`)
  }

  // Tempo: o mostrado bate com o calculado e cabe no escolhido.
  for (const d of pl.dias) {
    const calculado = d.tipo === 'cardio' && !d.hiit
      ? Math.min(DIA_CARDIO.minutos[nivel], pf.minutosPorTreino)
      : Math.ceil(duracaoDia(d.itens, d.hiit, d.aquecimento, unilaterais) / 60)
    if (d.minutosEstimados !== calculado) erros.push(`${d.nome}: tempo mostrado ${d.minutosEstimados}, calculado ${calculado}`)
    if (d.minutosEstimados > pf.minutosPorTreino) erros.push(`${d.nome}: ${d.minutosEstimados} min passa de ${pf.minutosPorTreino}`)
    if (d.tipo === 'forca' && d.aquecimento !== TEMPO.aquecimentoMinutos) erros.push('sem aquecimento')
    if (d.tipo === 'forca' && d.itens.length < 1) erros.push(`${d.nome} vazio`)
    if (d.tipo === 'forca' && d.itens.length > FORCA.maxExercicios[nivel]) erros.push(`${d.nome} com exercícios demais`)
  }
  const mins = forca.map((d) => d.minutosEstimados)
  const [menor, maior] = [Math.min(...mins), Math.max(...mins)]
  const faixa = menor === maior ? `${menor}` : `${menor} a ${maior}`
  if (!pl.textoTempo.includes(`cerca de ${faixa} minutos`)) erros.push(`texto de tempo "${pl.textoTempo}" não bate com ${faixa}`)

  // Dias de cardio explicados.
  const cardio = pl.dias.filter((d) => d.tipo === 'cardio').length
  if (cardio > 0 && !pl.textoDias?.includes(`São ${forca.length} de força e ${cardio} de cardio`)) erros.push('sem explicação dos dias de cardio')

  // O aviso de repetição só aparece quando um exercício se repete de verdade.
  const todos = forca.flatMap((d) => d.itens.map((i) => i.exercicioId))
  if (pl.avisoRepeticao && new Set(todos).size === todos.length) erros.push('aviso de repetição sem repetição')

  // Nunca sugere carga em quilos.
  if (/\bkg\b|quilo/i.test(JSON.stringify(pl))) erros.push('fala em quilos')
  return erros
}

function todasAsCombinacoes(catalogo: ExercicioBase[], opcoes: { tipos?: boolean } = {}) {
  const falhas: string[] = []
  let total = 0
  const anotar = (rotulo: string, erros: string[]) => { if (erros.length && falhas.length < 15) falhas.push(`${rotulo}: ${erros.join('; ')}`) }
  for (const objetivo of OBJETIVOS) for (const nivel of NIVEIS)
    for (const equipamentos of CONJUNTOS_EQUIP) for (const diasPorSemana of DIAS) for (const minutosPorTreino of MINUTOS) {
      const pf = perfil({ objetivo, nivel, equipamentos, diasPorSemana, minutosPorTreino })
      anotar(`${objetivo}/${nivel}/[${equipamentos}]/${diasPorSemana}d/${minutosPorTreino}min`, problemas(montarPlano(pf, catalogo, HOJE), pf, catalogo))
      total++
    }
  if (opcoes.tipos) {
    // Cada tipo de treino, em todas as combinações de nível e dias, com alguns conjuntos de equipamento.
    const alguns = [[], ['halteres', 'banco'], ['barra', 'banco', 'halteres', 'polia', 'maquina', 'barra-fixa', 'kettlebell']] as EquipamentoDisponivel[][]
    for (const t of TIPOS) for (const nivel of NIVEIS) for (const diasPorSemana of DIAS) for (const equipamentos of alguns) for (const minutosPorTreino of [30, 60]) {
      const pf = perfil({ nivel, diasPorSemana, equipamentos, minutosPorTreino, tipoTreino: t.id })
      anotar(`${t.id}/${nivel}/${diasPorSemana}d/[${equipamentos}]`, problemas(montarPlano(pf, catalogo, HOJE), pf, catalogo))
      total++
    }
  }
  return { falhas, total }
}

/** Biblioteca maior: cada exercício ganha uma cópia com outro id, como se o catálogo tivesse crescido. */
const AUMENTADO: ExercicioBase[] = [...CATALOGO_REGRAS, ...CATALOGO_REGRAS.map((e) => ({ ...e, id: `${e.id}-copia`, progressao: undefined }))]

describe('todas as combinações de objetivo, nível, equipamento, dias e minutos', () => {
  test('com o catálogo do gerador, em todos os tipos de treino', () => {
    const { falhas, total } = todasAsCombinacoes(CATALOGO_REGRAS, { tipos: true })
    expect(total).toBeGreaterThan(6 * 3 * 128 * 5 * 5)
    expect(falhas).toEqual([])
  }, 240_000)
  test('só com os 10 primeiros exercícios', () => {
    const { falhas } = todasAsCombinacoes(EXERCICIOS)
    expect(falhas).toEqual([])
  }, 240_000)
  test('acrescentar exercícios ao catálogo não quebra as regras', () => {
    const { falhas } = todasAsCombinacoes(AUMENTADO, { tipos: true })
    expect(falhas).toEqual([])
  }, 240_000)
})

// ---------- Tipos de treino ----------

describe('tipos de treino', () => {
  test('recomendação segue a tabela de config.ts', () => {
    const r = (nivel: Nivel, dias: number, objetivo: Objetivo = 'ganhar-massa') => recomendar({ nivel, diasPorSemana: dias, objetivo }).tipo
    expect([2, 3, 4, 5, 6].map((d) => r('iniciante', d))).toEqual(['corpo-inteiro', 'corpo-inteiro', 'corpo-inteiro-cardio', 'corpo-inteiro-cardio', 'corpo-inteiro-cardio'])
    expect([2, 3, 4, 5, 6].map((d) => r('intermediario', d))).toEqual(['corpo-inteiro', 'corpo-inteiro', 'superior-inferior', 'superior-inferior', 'superior-inferior'])
    expect([2, 3, 4, 5, 6].map((d) => r('avancado', d))).toEqual(['corpo-inteiro', 'corpo-inteiro', 'superior-inferior', 'ppl-ul', 'abc'])
  })
  test('perder gordura e condicionamento trocam um dia de força por cardio, se sobrarem 3', () => {
    const r = (nivel: Nivel, dias: number) => recomendar({ nivel, diasPorSemana: dias, objetivo: 'perder-gordura' })
    expect(r('intermediario', 4)).toMatchObject({ tipo: 'corpo-inteiro-cardio', forca: 3, cardio: 1 })
    expect(r('avancado', 5)).toMatchObject({ tipo: 'superior-inferior', forca: 4, cardio: 1 })
    expect(r('avancado', 6)).toMatchObject({ tipo: 'ppl-ul', forca: 5, cardio: 1 })
    expect(r('iniciante', 4)).toMatchObject({ forca: 3, cardio: 1 })
    expect(r('intermediario', 3)).toMatchObject({ forca: 3, cardio: 0 })
  })
  test('o motivo usa os dados da pessoa', () => {
    expect(recomendar({ nivel: 'intermediario', diasPorSemana: 4, objetivo: 'ganhar-massa' }).motivo)
      .toBe('Você tem 4 dias e já treina há algum tempo. Assim cada músculo trabalha duas vezes na semana.')
  })
  test('o Malhaí não monta divisões para iniciante', () => {
    for (const t of ['superior-inferior', 'abc', 'ppl-ul', 'abcde'] as TipoTreino[]) {
      expect(encaixe(t, 'iniciante', 4)).toMatchObject({ ok: false, motivo: 'nivel' })
      const pl = montarPlano(perfil({ nivel: 'iniciante', diasPorSemana: 4, tipoTreino: t }), CATALOGO_REGRAS, HOJE)
      expect(pl.tipo).toBe('corpo-inteiro-cardio')
    }
  })
  test('6 dias de força só no A/B/Pernas duas vezes, para avançado', () => {
    const pl = montarPlano(perfil({ nivel: 'avancado', diasPorSemana: 6, minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    expect(pl.tipo).toBe('abc')
    expect(pl.dias.filter((d) => d.tipo === 'forca').map((d) => d.foco)).toEqual(['empurrar', 'puxar', 'pernas', 'empurrar', 'puxar', 'pernas'])
    expect(encaixe('abc', 'intermediario', 6)).toEqual({ ok: true, forca: 3, cardio: 3 })
  })
  test('tipo que não combina com os dias explica e oferece outros dias', () => {
    const e = encaixe('superior-inferior', 'intermediario', 3)
    expect(e).toMatchObject({ ok: false, motivo: 'dias', diasQueServem: [4, 5, 6] })
    expect(e.ok ? '' : e.texto).toContain('mudar os dias para 4, 5 ou 6')
  })
  test('nenhum texto promete resultado', () => {
    const textos = JSON.stringify(TIPOS)
    expect(textos).not.toMatch(/comprovad|garantid|localizada|resultados? em \d+/i)
  })
})

// ---------- Casos específicos ----------

describe('regras específicas', () => {
  test('6 dias para iniciante: 3 de força e 3 de cardio, com a explicação', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', objetivo: 'perder-gordura', diasPorSemana: 6, minutosPorTreino: 60 }), CATALOGO_REGRAS, HOJE)
    expect(pl.dias.filter((d) => d.tipo === 'forca')).toHaveLength(3)
    expect(pl.textoDias).toMatch(/^Você escolheu 6 dias\. São 3 de força e 3 de cardio/)
    expect(pl.dias.find((d) => d.tipo === 'cardio' && !d.hiit)!.atividade).toMatch(/esteira/)
  })

  test('iniciante de academia completa: equilíbrio na semana', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', diasPorSemana: 6, minutosPorTreino: 60,
      equipamentos: ['barra', 'anilha', 'halteres', 'banco', 'kettlebell', 'elastico', 'polia', 'maquina', 'smith', 'barra-fixa', 'paralelas', 'esteira', 'bicicleta', 'remo'] }), CATALOGO_REGRAS, HOJE)
    const ex = (id: string) => CATALOGO_REGRAS.find((e) => e.id === id)!
    for (const d of pl.dias.filter((x) => x.tipo === 'forca')) {
      const ps = d.itens.map((i) => ex(i.exercicioId).padrao)
      expect(ps.filter((p) => p === 'joelho').length, d.nome).toBeLessThanOrEqual(1)
      for (const p of PADROES_PRINCIPAIS) expect(ps, `${d.nome} sem ${p}`).toContain(p)
    }
  })

  test('flexão inclinada (banco só de apoio) é de peso do corpo', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', equipamentos: ['banco'] }), CATALOGO_REGRAS, HOJE)
    const item = pl.dias.flatMap((d) => d.itens).find((i) => i.exercicioId === 'flexao-inclinada')
    expect(item).toBeDefined()
    expect(item!.pesoDoCorpo).toBe(true)
  })

  test('sem exercício de costas em casa, o plano avisa', () => {
    const pl = montarPlano(perfil({ nivel: 'iniciante', equipamentos: [] }), CATALOGO_REGRAS, HOJE)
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
    const pl = montarPlano(perfil({ nivel: 'avancado', objetivo: 'condicionamento', diasPorSemana: 5, minutosPorTreino: 60, equipamentos: [] }), CATALOGO_REGRAS, HOJE)
    const blocos = pl.dias.filter((d) => d.hiit).map((d) => d.hiit!)
    expect(blocos.length).toBeGreaterThan(0)
    for (const b of blocos) {
      expect(CATALOGO_REGRAS.find((e) => e.id === b.exercicioId)!.impacto).toBe('alto')
      expect(b.exercicioSemSalto).toBeDefined()
    }
  })

  test('o mesmo perfil gera sempre o mesmo plano', () => {
    const pf = perfil({ nivel: 'intermediario', diasPorSemana: 4, minutosPorTreino: 60 })
    const a = montarPlano(pf, CATALOGO_REGRAS, HOJE)
    const b = montarPlano(pf, [...CATALOGO_REGRAS].reverse(), HOJE)
    expect(b.dias).toEqual(a.dias)
  })

  test('favorito desempata a escolha', () => {
    const pf = perfil({ nivel: 'intermediario', diasPorSemana: 3, minutosPorTreino: 60 })
    const sem = montarPlano(pf, CATALOGO_REGRAS, HOJE).dias.flatMap((d) => d.itens.map((i) => i.exercicioId))
    const fora = CATALOGO_REGRAS.find((e) => e.padrao === 'joelho' && e.papel === 'principal' && !sem.includes(e.id) &&
      exerciciosPermitidos(pf, CATALOGO_REGRAS).includes(e) && e.resistencia !== 'corpo')!
    const com = montarPlano(pf, CATALOGO_REGRAS, HOJE, { favoritos: [fora.id] }).dias.flatMap((d) => d.itens.map((i) => i.exercicioId))
    expect(com).toContain(fora.id)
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
})
