// Regras de montagem do treino. Tudo em código, sem IA, para ser previsível e testável.
// Os números ficam em config.ts, para revisão por um profissional.
import type { ExercicioBase, GrupoTreino } from '../boneco/tipos'
import {
  AJUSTE_INICIANTE, CAMINHADA_FINAL, DESCANSO_MAX_POR_TEMPO, DIA_LEVE, DIAS_DA_SEMANA, FORCA, HIIT, IDADE_MINIMA, NOMES_DIAS, PRESCRICAO,
  REPETICOES_PESO_DO_CORPO, SEGUNDOS_POR_NIVEL, TEMPO, VERSAO_REGRAS, VERSAO_TRIAGEM,
} from './config'
import type {
  BlocoHiit, DiaTreino, FocoDia, ItemTreino, Nivel, Objetivo, Perfil, Plano, Saude, Sensacao, Triagem,
} from './tipos'

export { IDADE_MINIMA, ORIENTACAO_CARGA, ORIENTACAO_PESO_DO_CORPO } from './config'

export function idadeEm(nascimento: string, hoje: Date): number {
  const [a, m, d] = nascimento.split('-').map(Number)
  let idade = hoje.getFullYear() - a
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) idade--
  return idade
}

export type Avaliacao = { liberado: true } | { liberado: false; motivo: 'menor' | 'saude' }

const isoDe = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Resultado da triagem de saúde: qualquer resposta "sim" bloqueia. Só o resultado é guardado, não as respostas. */
export function triar(respostas: Saude, hoje: Date): Triagem {
  return { liberado: !Object.values(respostas).some(Boolean), data: isoDe(hoje), versao: VERSAO_TRIAGEM }
}

/** Decide se o treino pode ser montado. */
export function avaliar(perfil: Pick<Perfil, 'nascimento' | 'triagem'>, hoje: Date): Avaliacao {
  if (idadeEm(perfil.nascimento, hoje) < IDADE_MINIMA) return { liberado: false, motivo: 'menor' }
  if (!perfil.triagem?.liberado) return { liberado: false, motivo: 'saude' }
  return { liberado: true }
}

const ORDEM_NIVEL: Record<Nivel, number> = { iniciante: 0, intermediario: 1, avancado: 2 }

/** Exercícios que combinam com o nível e com todo o equipamento disponível. */
export function exerciciosPermitidos<T extends ExercicioBase>(perfil: Pick<Perfil, 'nivel' | 'equipamentos'>, biblioteca: T[]): T[] {
  return biblioteca.filter((ex) =>
    ORDEM_NIVEL[ex.nivel] <= ORDEM_NIVEL[perfil.nivel] &&
    // Alto impacto (com saltos) nunca entra para iniciante.
    !(perfil.nivel === 'iniciante' && ex.impacto === 'alto') &&
    ex.equipamento.every((e) => perfil.equipamentos.includes(e)))
}

/**
 * Das versões de um mesmo movimento (flexão na parede, com joelhos, completa), fica só uma:
 * a mais fácil para iniciante e a mais difícil permitida para os outros níveis.
 */
function umaVersaoPorFamilia<T extends ExercicioBase>(lista: T[], nivel: Nivel): T[] {
  const escolhida = new Map<string, T>()
  for (const ex of lista) {
    if (!ex.progressao) continue
    const atual = escolhida.get(ex.progressao.familia)
    const melhor = !atual || (nivel === 'iniciante'
      ? ex.progressao.ordem < atual.progressao!.ordem
      : ex.progressao.ordem > atual.progressao!.ordem)
    if (melhor) escolhida.set(ex.progressao.familia, ex)
  }
  return lista.filter((ex) => !ex.progressao || escolhida.get(ex.progressao.familia) === ex)
}

/** Exercícios que entram na montagem para este perfil (nível, equipamento e uma versão por família). */
export function poolDoPerfil<T extends ExercicioBase>(perfil: Pick<Perfil, 'nivel' | 'equipamentos'>, biblioteca: T[]): T[] {
  return umaVersaoPorFamilia(exerciciosPermitidos(perfil, biblioteca), perfil.nivel)
}

export const TEXTO_OBJETIVO: Record<Objetivo, string> = {
  'perder-gordura': 'perder gordura',
  'ganhar-massa': 'ganhar massa',
  definir: 'definir',
  forca: 'ganhar força',
  condicionamento: 'melhorar o condicionamento',
  saude: 'cuidar da saúde',
}

export const TEXTO_NIVEL: Record<Nivel, string> = {
  iniciante: 'iniciante',
  intermediario: 'intermediário',
  avancado: 'avançado',
}

export interface Prescricao { series: number; repeticoes: [number, number]; descanso: number; hiit: boolean }

/** Séries, repetições e descanso conforme objetivo e nível. Iniciantes começam com menos. */
export function prescricao(objetivo: Objetivo, nivel: Nivel): Prescricao {
  const base = PRESCRICAO[objetivo]
  if (nivel !== 'iniciante') return { ...base }
  const a = AJUSTE_INICIANTE
  return {
    series: Math.max(a.seriesMinimas, base.series - a.seriesAMenos),
    repeticoes: objetivo === 'forca' ? a.forca.repeticoes : base.repeticoes,
    descanso: objetivo === 'forca' ? a.forca.descanso : base.descanso + a.descansoExtra,
    hiit: base.hiit,
  }
}

/** Exercício com o peso do corpo, contado por repetições. */
export const ehPesoDoCorpo = (ex: ExercicioBase) => ex.equipamento.length === 0 && ex.grupo !== 'cardio' && ex.medida === 'repeticoes'

function item(ex: ExercicioBase, p: Prescricao, nivel: Nivel): ItemTreino {
  if (ex.medida === 'segundos') {
    return { exercicioId: ex.id, series: p.series, segundos: SEGUNDOS_POR_NIVEL[nivel], descanso: Math.min(p.descanso, DESCANSO_MAX_POR_TEMPO) }
  }
  if (ehPesoDoCorpo(ex)) {
    return { exercicioId: ex.id, series: p.series, repeticoes: REPETICOES_PESO_DO_CORPO[nivel], descanso: p.descanso, pesoDoCorpo: true }
  }
  return { exercicioId: ex.id, series: p.series, repeticoes: p.repeticoes, descanso: p.descanso }
}

/** Tempo estimado de um item, em segundos. Exercícios de um lado só contam em dobro. */
export function duracaoItem(i: ItemTreino, unilateral = false): number {
  const porSerie = (i.segundos ?? i.repeticoes![1] * TEMPO.segundosPorRepeticao) * (unilateral ? 2 : 1)
  return i.series * porSerie + (i.series - 1) * i.descanso + TEMPO.trocaDeExercicio
}

export function duracaoHiit(h: Pick<BlocoHiit, 'preparo' | 'esforco' | 'descanso' | 'rodadas'>): number {
  return h.preparo + h.rodadas * h.esforco + (h.rodadas - 1) * h.descanso
}

/** Duração de um dia, em segundos: aquecimento, exercícios e HIIT. */
export function duracaoDia(itens: ItemTreino[], hiit?: BlocoHiit, aquecimentoMin = 0, unilaterais: Set<string> = new Set()): number {
  return aquecimentoMin * 60 +
    itens.reduce((t, i) => t + duracaoItem(i, unilaterais.has(i.exercicioId)), 0) +
    (hiit ? duracaoHiit(hiit) : 0)
}

/** Dois dias da semana vizinhos (domingo e segunda também são). */
export const vizinhos = (a: number, b: number) => (b - a + 7) % 7 === 1 || (a - b + 7) % 7 === 1

function subconjuntos<T>(lista: T[], n: number): T[][] {
  if (n === 0) return [[]]
  if (lista.length < n) return []
  const [primeiro, ...resto] = lista
  return [...subconjuntos(resto, n - 1).map((s) => [primeiro, ...s]), ...subconjuntos(resto, n)]
}

/** Tamanho de cada sequência de dias seguidos (em volta da semana). */
function blocosSeguidos(dias: number[]): number[] {
  const marcado = new Set(dias)
  const blocos: number[] = []
  for (const d of dias) {
    if (marcado.has((d + 6) % 7)) continue
    let n = 0
    for (let x = d; marcado.has(x) && n < 7; x = (x + 1) % 7) n++
    blocos.push(n)
  }
  return blocos.length || !dias.length ? blocos : [dias.length]
}

/** Escolhe em quais dias da semana cai a força: o mais espalhado possível. */
export function diasDeForca(semana: number[], quantos: number, permiteSeguidos: boolean): number[] {
  const opcoes = subconjuntos(semana, quantos)
    .filter((s) => permiteSeguidos || s.every((a) => s.every((b) => a === b || !vizinhos(a, b))))
  const custo = (s: number[]) => blocosSeguidos(s).reduce((t, n) => t + n * n, 0)
  opcoes.sort((a, b) => custo(a) - custo(b))
  return opcoes[0] ?? semana.slice(0, 1)
}

type FocoForca = Exclude<FocoDia, 'leve'>

/** Grupos de cada tipo de dia, em ordem de prioridade. O número diz qual opção do grupo usar. */
const COMPOSICAO: Record<FocoForca, [GrupoTreino, number][]> = {
  'corpo-inteiro': [['inferior', 0], ['empurrar', 0], ['puxar', 0], ['core', 0], ['inferior', 1], ['empurrar', 1], ['puxar', 1], ['bracos', 0]],
  superior: [['empurrar', 0], ['puxar', 0], ['empurrar', 1], ['puxar', 1], ['bracos', 0], ['empurrar', 2], ['puxar', 2]],
  inferior: [['inferior', 0], ['inferior', 1], ['core', 0], ['inferior', 2], ['core', 1], ['inferior', 3]],
}
export const GRUPOS_DO_FOCO: Record<FocoForca, GrupoTreino[]> = {
  'corpo-inteiro': ['inferior', 'empurrar', 'puxar', 'core', 'bracos'],
  superior: ['empurrar', 'puxar', 'bracos'],
  inferior: ['inferior', 'core'],
}
/** Toda semana precisa destes grupos. */
export const GRUPOS_OBRIGATORIOS: GrupoTreino[] = ['inferior', 'empurrar', 'puxar', 'core']

export const FALTA_GRUPO: Record<string, string> = {
  inferior: 'Ainda não há exercício de pernas para o seu nível e equipamento.',
  empurrar: 'Ainda não há exercício de peito e ombros (empurrar) para o seu nível e equipamento. Ele entra assim que a biblioteca crescer.',
  puxar: 'Ainda não há exercício de costas para o seu nível e equipamento, então este treino não trabalha as costas. Ele entra assim que a biblioteca crescer.',
  core: 'Ainda não há exercício de abdômen para o seu nível e equipamento.',
}

const LETRAS = 'ABCDEF'
const TEXTO_CARDIO: Record<string, string> = {
  esteira: 'na esteira', parque: 'no parque', bicicleta: 'de bicicleta', natacao: 'nadando', corda: 'pulando corda',
}

function listaComOu(itens: string[]) {
  return itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`
}

const faixa = (a: number, b: number) => (a === b ? `${a}` : `${a} a ${b}`)
const mesmoConjunto = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))

export function montarPlano(perfil: Perfil, biblioteca: ExercicioBase[], hoje = new Date()): Plano {
  const aval = avaliar(perfil, hoje)
  if (!aval.liberado) throw new Error('Treino não liberado para este perfil')
  const nivel = perfil.nivel
  const p = prescricao(perfil.objetivo, nivel)
  const permitidos = poolDoPerfil(perfil, biblioteca)
  const unilaterais = new Set(permitidos.filter((e) => e.unilateral).map((e) => e.id))
  const grupoDe = (id: string) => permitidos.find((e) => e.id === id)!.grupo
  const pool = (g: GrupoTreino) => permitidos.filter((e) => e.grupo === g)
  const orcamento = perfil.minutosPorTreino * 60
  const aquec = TEMPO.aquecimentoMinutos
  const cabe = (itens: ItemTreino[], hiit?: BlocoHiit) => duracaoDia(itens, hiit, aquec, unilaterais) <= orcamento
  const novoItem = (ex: ExercicioBase) => item(ex, p, nivel)
  /**
   * Troca um exercício do dia (de preferência pelo mesmo grupo) para que o conjunto não repita
   * um dia anterior do mesmo tipo. Se não couber no tempo, o exercício novo entra com menos séries.
   */
  const variar = (itens: ItemTreino[], foco: FocoForca, antes: string[][], podeTirar: (id: string, mesmoGrupo: boolean) => boolean) => {
    const ids = itens.map((i) => i.exercicioId)
    if (!antes.some((a) => mesmoConjunto(a, ids))) return itens
    const opcoes = GRUPOS_DO_FOCO[foco].flatMap(pool).filter((e) => !ids.includes(e.id))
    const trocas = itens.flatMap((it, pos) => opcoes.map((ex) => ({ pos, ex, mesmo: ex.grupo === grupoDe(it.exercicioId) })))
      .filter(({ pos, mesmo }) => podeTirar(itens[pos].exercicioId, mesmo))
      .sort((x, y) => Number(y.mesmo) - Number(x.mesmo) || y.pos - x.pos)
    for (const { pos, ex } of trocas) {
      for (let series = itens[pos].series; series >= Math.min(2, itens[pos].series); series--) {
        const tentativa = itens.map((i, j) => (j === pos ? { ...novoItem(ex), series } : i))
        if (cabe(tentativa) && !antes.some((a) => mesmoConjunto(a, tentativa.map((i) => i.exercicioId)))) return tentativa
      }
    }
    return itens
  }

  // 1. Em que dias cai cada treino.
  const n = perfil.diasPorSemana
  const semana = DIAS_DA_SEMANA[n] ?? DIAS_DA_SEMANA[3]
  const avisos: string[] = []
  let nForca = Math.min(n, FORCA.maxDias[nivel])
  let dividir = nForca >= FORCA.diasParaDividir
  // Dividir só faz sentido se cada metade tiver pelo menos 2 exercícios.
  const distintos = (gs: GrupoTreino[]) => gs.flatMap(pool).length
  if (dividir && (distintos(GRUPOS_DO_FOCO.superior) < 2 || distintos(GRUPOS_DO_FOCO.inferior) < 2)) {
    dividir = false
    nForca = Math.min(nForca, FORCA.diasParaDividir - 1)
    avisos.push(`Com os exercícios disponíveis para o seu equipamento, o treino fica em ${nForca} dias de força de corpo inteiro. Os outros dias são leves.`)
  }
  // Corpo inteiro trabalha todos os grupos: nunca em dias seguidos.
  const forca = diasDeForca(semana, nForca, dividir && FORCA.permiteDiasSeguidos[nivel])

  // 2. Dias de força: corpo inteiro, ou superior e inferior alternados.
  const vezDoFoco: Record<string, number> = {}
  const conjuntosDoFoco: Record<string, string[][]> = {}
  const dias: DiaTreino[] = []
  forca.forEach((diaSemana, k) => {
    const foco: FocoForca = dividir ? (k % 2 === 0 ? 'superior' : 'inferior') : 'corpo-inteiro'
    const vez = (vezDoFoco[foco] = (vezDoFoco[foco] ?? -1) + 1)
    const candidatos: ExercicioBase[] = []
    for (const [g, desl] of COMPOSICAO[foco]) {
      const lista = pool(g)
      if (desl >= lista.length) continue
      const ex = lista[(vez + desl) % lista.length]
      if (!candidatos.includes(ex)) candidatos.push(ex)
    }
    let itens: ItemTreino[] = []
    for (const ex of candidatos) {
      if (itens.length >= FORCA.maxExercicios[nivel]) break
      const novo = novoItem(ex)
      if (cabe([...itens, novo])) itens.push(novo)
    }
    // Pouco tempo: reduz as séries e mantém pelo menos dois exercícios.
    if (itens.length < 2 && candidatos.length >= 2) {
      itens = candidatos.slice(0, 2).map((ex) => ({ ...novoItem(ex), series: 2 }))
      if (!cabe(itens)) itens = itens.map((i) => ({ ...i, series: 1 }))
      while (itens.length > 1 && !cabe(itens)) itens.pop()
    }
    // Dois dias do mesmo tipo não podem ser o mesmo treino com a ordem trocada.
    const anteriores = (conjuntosDoFoco[foco] ??= [])
    itens = variar(itens, foco, anteriores, () => true)
    const ids = () => itens.map((i) => i.exercicioId)
    anteriores.push(ids())
    dias.push({ nome: '', tipo: 'forca', foco, diaSemana, itens, aquecimento: aquec, minutosEstimados: 0 })
  })

  // 3. Equilíbrio da semana: cada grupo obrigatório aparece, ou a falta é dita na tela.
  const vezesNaSemana = (id: string) => dias.reduce((t, d) => t + d.itens.filter((i) => i.exercicioId === id).length, 0)
  const grupoNaSemana = (g: GrupoTreino) => dias.reduce((t, d) => t + d.itens.filter((i) => grupoDe(i.exercicioId) === g).length, 0)
  /** Pode sair sem deixar um grupo obrigatório de fora da semana. */
  const podeSair = (id: string) => !GRUPOS_OBRIGATORIOS.includes(grupoDe(id)) || grupoNaSemana(grupoDe(id)) > 1
  for (const g of GRUPOS_OBRIGATORIOS) {
    const lista = pool(g)
    if (!lista.length) { avisos.push(FALTA_GRUPO[g]); continue }
    if (grupoNaSemana(g)) continue
    const aceitam = dias.filter((d) => GRUPOS_DO_FOCO[d.foco as FocoForca].includes(g))
    const novo = novoItem(lista[0])
    let colocado = false
    for (const d of aceitam) {
      // Cabe como mais um exercício?
      if (d.itens.length < FORCA.maxExercicios[nivel] && cabe([...d.itens, novo])) { d.itens.push(novo); colocado = true; break }
      // Ou entra no lugar de um exercício que se repete na semana.
      const pos = [...d.itens.keys()].reverse().find((j) => vezesNaSemana(d.itens[j].exercicioId) > 1 && podeSair(d.itens[j].exercicioId))
      if (pos !== undefined && cabe(d.itens.map((i, j) => (j === pos ? novo : i)))) {
        d.itens[pos] = novo
        colocado = true
        break
      }
    }
    // Último recurso: entra com menos séries no lugar de um exercício que pode sair, e o dia encolhe até caber.
    for (const d of colocado ? [] : aceitam) {
      const pos = [...d.itens.keys()].reverse().find((j) => podeSair(d.itens[j].exercicioId))
      if (pos === undefined) continue
      d.itens[pos] = { ...novo, series: Math.min(2, novo.series) }
      for (let j = d.itens.length - 1; j >= 0 && !cabe(d.itens); j--) {
        if (j !== pos && podeSair(d.itens[j].exercicioId) && d.itens.length > 2) d.itens.splice(j, 1)
      }
      if (!cabe(d.itens)) d.itens = d.itens.map((i) => ({ ...i, series: 1 }))
      break
    }
  }

  // Depois do equilíbrio, confere de novo: nenhum dia igual a outro do mesmo tipo.
  // A troca não pode tirar um grupo obrigatório da semana.
  for (const [k, d] of dias.entries()) {
    const antes = dias.slice(0, k).filter((x) => x.foco === d.foco).map((x) => x.itens.map((i) => i.exercicioId))
    d.itens = variar(d.itens, d.foco as FocoForca, antes, (id, mesmo) => mesmo || podeSair(id))
  }

  // 4. Dias leves completam a semana.
  for (const diaSemana of semana.filter((d) => !forca.includes(d))) {
    dias.push({
      nome: 'Dia leve', tipo: 'leve', foco: 'leve', diaSemana, itens: [], aquecimento: 0,
      atividade: DIA_LEVE.texto, minutosEstimados: 0,
    })
  }
  dias.sort((a, b) => a.diaSemana - b.diaSemana)

  // 5. HIIT: limite por nível, nunca em dias seguidos; iniciante só sem saltos.
  if (p.hiit) {
    const cardio = permitidos.filter((e) => e.grupo === 'cardio' && e.equipamento.length === 0)
    const baixo = cardio.filter((e) => e.impacto === 'baixo')
    const principal = HIIT.soBaixoImpacto[nivel] ? baixo[0] : (cardio.find((e) => e.impacto === 'alto') ?? baixo[0])
    if (!principal) {
      avisos.push(HIIT.soBaixoImpacto[nivel]
        ? 'Para começar, o HIIT precisa ser sem saltos, e essa versão ainda não está na biblioteca. Por enquanto, os dias leves cuidam do cardio.'
        : 'Ainda não há exercício de HIIT para o seu equipamento.')
    } else {
      const semSalto = principal.impacto === 'baixo' ? undefined : baixo[0]?.id
      const cheio: BlocoHiit = { exercicioId: principal.id, ...(semSalto ? { exercicioSemSalto: semSalto } : {}), ...HIIT.blocos[nivel] }
      const ordem = [...dias.filter((d) => d.tipo === 'leve'), ...dias.filter((d) => d.tipo === 'forca')]
      const comHiit: number[] = []
      for (const d of ordem) {
        if (comHiit.length >= HIIT.maxPorSemana[nivel]) break
        if (comHiit.some((x) => vizinhos(x, d.diaSemana))) continue
        const bloco = [cheio, { ...cheio, rodadas: HIIT.rodadasReduzidas }].find((b) => cabe(d.itens, b))
        if (!bloco) continue
        d.hiit = bloco
        if (d.tipo === 'leve') {
          d.aquecimento = aquec
          d.atividade = 'HIIT curto. Depois, se quiser, caminhe alguns minutos para desacelerar.'
        }
        comHiit.push(d.diaSemana)
      }
    }
  }

  // 6. Nomes e tempos.
  const contaFoco: Record<string, number> = {}
  for (const d of dias) {
    if (d.tipo === 'forca') {
      const k = (contaFoco[d.foco] = (contaFoco[d.foco] ?? -1) + 1)
      d.nome = d.foco === 'corpo-inteiro' ? `Treino ${LETRAS[k]}` : `${d.foco === 'superior' ? 'Superior' : 'Inferior'} ${LETRAS[k]}`
    }
    d.minutosEstimados = d.tipo === 'leve' && !d.hiit
      ? Math.min(DIA_LEVE.minutos, perfil.minutosPorTreino)
      : Math.ceil(duracaoDia(d.itens, d.hiit, d.aquecimento, unilaterais) / 60)
  }

  // Iniciante com 45 minutos ou mais: o tempo que sobra vira uma caminhada leve opcional, sem mais séries.
  if (nivel === 'iniciante' && perfil.minutosPorTreino >= CAMINHADA_FINAL.minutosMinimosDoTreino) {
    for (const d of dias) {
      if (d.tipo !== 'forca') continue
      const sobra = Math.min(CAMINHADA_FINAL.maximo, perfil.minutosPorTreino - d.minutosEstimados)
      if (sobra >= CAMINHADA_FINAL.minimo) d.caminhadaOpcional = Math.floor(sobra / 5) * 5
    }
  }

  // 7. Textos: por que ficou assim, divisão de dias e tempo real.
  const diasForca = dias.filter((d) => d.tipo === 'forca')
  const minutos = diasForca.map((d) => d.minutosEstimados)
  const [menor, maior] = [Math.min(...minutos), Math.max(...minutos)]
  const textoTempo = maior <= perfil.minutosPorTreino * TEMPO.fracaoParaAvisar
    ? `Seu treino leva cerca de ${faixa(menor, maior)} minutos, com ${aquec} de aquecimento. Você não precisa usar os ${perfil.minutosPorTreino} para começar bem.`
    : `Seu treino leva cerca de ${faixa(menor, maior)} minutos, com ${aquec} de aquecimento, dentro dos ${perfil.minutosPorTreino} que você escolheu.`

  const nLeves = n - nForca
  const textoDias = nLeves > 0
    ? `Você escolheu ${n} dias. São ${nForca} de força e ${nLeves} ${nLeves === 1 ? 'mais leve' : 'mais leves'}, porque o descanso faz parte do treino.`
    : undefined

  const itensForca = diasForca.flatMap((d) => d.itens)
  const temCarga = itensForca.some((i) => !i.pesoDoCorpo && i.repeticoes)
  const temCorpo = itensForca.some((i) => i.pesoDoCorpo)
  const nHiit = dias.filter((d) => d.hiit).length
  const corpo = REPETICOES_PESO_DO_CORPO[nivel]
  const reps = [
    temCarga ? `${p.repeticoes[0]} a ${p.repeticoes[1]} repetições nos exercícios com peso` : '',
    temCorpo ? `${corpo[0]} a ${corpo[1]}${temCarga ? '' : ' repetições'} nos de peso do corpo` : '',
  ].filter(Boolean)
  const motivo =
    `Como você quer ${TEXTO_OBJETIVO[perfil.objetivo]} e está no nível ${TEXTO_NIVEL[nivel]}, ` +
    (dividir
      ? `os ${nForca} dias de força alternam a parte de cima e a parte de baixo do corpo, para cada grupo descansar`
      : `cada dia de força trabalha o corpo inteiro, sem força em dias seguidos`) +
    `. São ${p.series} séries${reps.length ? ` de ${reps.join(' e ')}` : ''}, com ${p.descanso} segundos de descanso` +
    (nHiit === 1 ? ', e HIIT 1 vez na semana' : nHiit > 1 ? `, e HIIT ${nHiit} vezes na semana, em dias separados` : '') + '.'

  const todos = itensForca.map((i) => i.exercicioId)
  const avisoRepeticao = new Set(todos).size < todos.length

  let cardio: string | undefined
  if (perfil.cardioMinutosSemana > 0) {
    const onde = perfil.cardioOnde.map((o) => TEXTO_CARDIO[o])
    cardio = `Cardio: ${perfil.cardioMinutosSemana} minutos por semana${onde.length ? `, ${listaComOu(onde)}` : ''}, nos dias leves ou depois do treino.`
  }

  return { versao: VERSAO_REGRAS, criadoEm: hoje.toISOString(), dias, motivo, textoDias, textoTempo, avisos, avisoRepeticao, cardio }
}

/** Nome do dia da semana em que um treino cai. */
export const nomeDiaSemana = (d: number) => NOMES_DIAS[d]

/** Alternativas compatíveis para trocar um exercício durante o treino. */
export function alternativasPara<T extends ExercicioBase>(exercicioId: string, perfil: Perfil, biblioteca: T[], jaNoDia: string[]): T[] {
  const ex = biblioteca.find((e) => e.id === exercicioId)
  if (!ex) return []
  const permitidos = exerciciosPermitidos(perfil, biblioteca).filter((e) => e.id !== ex.id && !jaNoDia.includes(e.id))
  const indicadas = permitidos.filter((e) => ex.alternativas.includes(e.id))
  const mesmoGrupo = permitidos.filter((e) => e.grupo === ex.grupo && !indicadas.includes(e))
  // Só troca por outro com a mesma medida (repetições ou tempo), para manter as séries do plano.
  return [...indicadas, ...mesmoGrupo].filter((e) => e.medida === ex.medida)
}

/**
 * Depois do treino a pessoa diz como foi um exercício que tem versões (fácil, adequado ou difícil).
 * Sugere a versão da próxima vez, entre as disponíveis.
 */
export function sugerirVersao<T extends ExercicioBase>(atual: T, sensacao: Sensacao, disponiveis: T[]): { exercicio: T; texto: string } {
  const fam = atual.progressao
  if (!fam) return { exercicio: atual, texto: '' }
  const versoes = disponiveis.filter((e) => e.progressao?.familia === fam.familia).sort((a, b) => a.progressao!.ordem - b.progressao!.ordem)
  const pos = versoes.findIndex((e) => e.id === atual.id)
  if (sensacao === 'facil') {
    const prox = versoes[pos + 1]
    return prox
      ? { exercicio: prox, texto: `Da próxima vez, tente: ${prox.nome}.` }
      : { exercicio: atual, texto: 'Você já está na versão mais difícil. Da próxima vez, faça as repetições mais devagar.' }
  }
  if (sensacao === 'dificil') {
    const ant = versoes[pos - 1]
    return ant
      ? { exercicio: ant, texto: `Da próxima vez, vamos de ${ant.nome}. Voltar um passo também é progresso.` }
      : { exercicio: atual, texto: 'Da próxima vez, faça menos repetições e pare quando sentir que faria só mais 2.' }
  }
  return { exercicio: atual, texto: 'Ótimo. Da próxima vez, mantenha a mesma versão.' }
}
