// Regras de montagem do treino. Tudo em código, sem IA, para ser previsível e testável.
// Os números ficam em config.ts, para revisão por um profissional.
import type { ExercicioBase, Padrao, Papel } from '../boneco/tipos'
import {
  AJUSTE_INICIANTE, CAMINHADA_FINAL, DESCANSO_MAX_POR_TEMPO, DIA_CARDIO, DIAS_DA_SEMANA, FORCA, HIIT, IDADE_MINIMA, NOMES_DIAS, PRESCRICAO,
  REPETICOES_PESO_DO_CORPO, SEGUNDOS_POR_NIVEL, TEMPO, VERSAO_REGRAS, VERSAO_TRIAGEM,
} from './config'
import { encaixe, escolherDiasForca, focosDoTipo, infoTipo, recomendar, vizinhos } from './tiposTreino'
import type {
  BlocoHiit, DiaTreino, FocoForca, ItemTreino, Nivel, Objetivo, Perfil, Plano, Saude, Sensacao, TipoTreino, Triagem,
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

/** Exercício com o peso do corpo, contado por repetições. Vem do campo "resistencia" do catálogo, não da lista de equipamentos. */
export const ehPesoDoCorpo = (ex: ExercicioBase) => ex.resistencia === 'corpo' && ex.grupo !== 'cardio' && ex.medida === 'repeticoes'

/** Séries, repetições (ou tempo) e descanso de um exercício, conforme objetivo e nível. Também preenche o montador. */
export function itemPadrao(ex: ExercicioBase, perfil: Pick<Perfil, 'objetivo' | 'nivel'>): ItemTreino {
  return item(ex, prescricao(perfil.objetivo, perfil.nivel), perfil.nivel)
}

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

/** Duração de um dia, em segundos: aquecimento, exercícios e HIIT. No bi-set, o primeiro da dupla não tem descanso. */
export function duracaoDia(itens: ItemTreino[], hiit?: BlocoHiit, aquecimentoMin = 0, unilaterais: Set<string> = new Set()): number {
  return aquecimentoMin * 60 +
    itens.reduce((t, i, k) => t + duracaoItem(i.conjugado && itens[k + 1] ? { ...i, descanso: 0 } : i, unilaterais.has(i.exercicioId)), 0) +
    (hiit ? duracaoHiit(hiit) : 0)
}

export { vizinhos } from './tiposTreino'

/** Escolhe em quais dias da semana cai a força: o mais espalhado possível. */
export const diasDeForca = escolherDiasForca

/** Uma vaga do dia: que padrão de movimento entra, com que papel e, se der, de que região. */
interface Vaga {
  padroes: Padrao[]
  papel: Papel | 'qualquer'
  regioes?: string[]
  /** Sem ela o dia perde o sentido (joelho e quadril num dia inferior, por exemplo). */
  essencial?: boolean
}
const P = (padrao: Padrao, regioes?: string[]): Vaga => ({ padroes: [padrao], papel: 'principal', regioes, essencial: true })
const P2 = (padrao: Padrao, regioes?: string[]): Vaga => ({ padroes: [padrao], papel: 'principal', regioes })
const Q = (padroes: Padrao[], regioes?: string[]): Vaga => ({ padroes, papel: 'qualquer', regioes })
const C = (padroes: Padrao[], regioes?: string[]): Vaga => ({ padroes, papel: 'complementar', regioes })
const PEITO = ['Peito']
const OMBROS = ['Ombros']
const BICEPS = ['Bíceps']
const TRICEPS = ['Tríceps']

/**
 * Vagas de cada tipo de dia, em ordem de prioridade.
 * Dois principais do mesmo padrão só entram depois que os outros padrões do dia entraram.
 */
function vagasDoFoco(foco: FocoForca, vezDoCorpoInteiro: number): Vaga[] {
  switch (foco) {
    case 'corpo-inteiro': {
      // Com 3 dias de corpo inteiro, peito em pelo menos 2. O terceiro pode ser ombro.
      const empurrar = vezDoCorpoInteiro % 3 === 2 ? ['Ombros', 'Peito'] : PEITO
      return [P('joelho'), P('quadril'), P('empurrar', empurrar), P('puxar'), C(['core']),
        C(['empurrar', 'puxar', 'bracos']), C(['bracos', 'panturrilha', 'quadril', 'joelho'])]
    }
    case 'superior':
      return [P('empurrar', PEITO), P('puxar'), P2('empurrar', OMBROS), P2('puxar'), C(['bracos'], BICEPS), C(['bracos'], TRICEPS), C(['empurrar', 'puxar'])]
    case 'inferior':
      return [P('joelho'), P('quadril'), Q(['joelho']), Q(['quadril']), C(['core']), C(['panturrilha'])]
    case 'empurrar':
      return [P('empurrar', PEITO), P2('empurrar', OMBROS), P2('empurrar', PEITO), C(['empurrar'], OMBROS), C(['bracos'], TRICEPS), C(['empurrar'], PEITO), C(['bracos'], TRICEPS)]
    case 'puxar':
      return [P('puxar'), P2('puxar'), C(['puxar']), C(['bracos'], BICEPS), P2('puxar'), C(['bracos'], BICEPS), C(['core'])]
    case 'pernas':
      return [P('joelho'), P('quadril'), P2('joelho'), P2('quadril'), C(['panturrilha']), C(['core']), Q(['joelho', 'quadril'])]
    case 'peito':
      return [P('empurrar', PEITO), P2('empurrar', PEITO), C(['empurrar'], PEITO), P2('empurrar', PEITO), C(['bracos'], TRICEPS), C(['core'])]
    case 'costas':
      return [P('puxar'), P2('puxar'), P2('puxar'), C(['puxar']), C(['quadril'], ['Lombar']), C(['core'])]
    case 'ombros':
      return [P('empurrar', OMBROS), C(['empurrar'], OMBROS), C(['puxar'], OMBROS), C(['puxar'], ['Trapézio']), C(['empurrar'], OMBROS), C(['core'])]
    case 'bracos':
      return [{ ...C(['bracos'], BICEPS), essencial: true }, { ...C(['bracos'], TRICEPS), essencial: true }, C(['bracos'], BICEPS),
        C(['bracos'], TRICEPS), C(['bracos'], ['Antebraço']), C(['core'])]
    case 'livre':
      return [P('joelho'), P('empurrar'), P('puxar'), P('quadril'), C(['core'])]
  }
}

/** Os quatro padrões principais que toda semana precisa ter, e o core. */
export const PADROES_PRINCIPAIS: Padrao[] = ['joelho', 'quadril', 'empurrar', 'puxar']
export const PADROES_DA_SEMANA: Padrao[] = [...PADROES_PRINCIPAIS, 'core']

export const NOME_PADRAO: Record<string, string> = {
  joelho: 'pernas (joelho)', quadril: 'glúteos e posterior de coxa (quadril)', empurrar: 'peito e ombros (empurrar)',
  puxar: 'costas (puxar)', core: 'abdômen',
}

export const FALTA_GRUPO: Record<string, string> = {
  joelho: 'Ainda não há exercício de pernas (joelho) para o seu nível e equipamento.',
  quadril: 'Ainda não há exercício de glúteos e posterior de coxa para o seu nível e equipamento.',
  empurrar: 'Ainda não há exercício de peito e ombros (empurrar) para o seu nível e equipamento. Ele entra assim que a biblioteca crescer.',
  puxar: 'Ainda não há exercício de costas para o seu nível e equipamento, então este treino não trabalha as costas. Ele entra assim que a biblioteca crescer.',
  core: 'Ainda não há exercício de abdômen para o seu nível e equipamento.',
}

export const SEM_TEMPO_CORE = (min: number) =>
  `Com ${min} minutos, não sobrou tempo para um exercício de abdômen. Se puder, faça uma prancha curta no fim.`

export const AVISO_REPETICAO = 'Alguns exercícios se repetem porque poucos combinam com o seu equipamento.'

const LETRAS = 'ABCDEF'
const TEXTO_CARDIO: Record<string, string> = {
  esteira: 'na esteira', parque: 'no parque', bicicleta: 'de bicicleta', natacao: 'nadando', corda: 'pulando corda',
}
const NOME_DIA_FOCO: Record<FocoForca, string> = {
  'corpo-inteiro': 'Treino', superior: 'Superior', inferior: 'Inferior', empurrar: 'A · Peito, ombro e tríceps',
  puxar: 'B · Costas e bíceps', pernas: 'C · Pernas', peito: 'Peito', costas: 'Costas', ombros: 'Ombros', bracos: 'Braços', livre: 'Treino',
}

function listaComOu(itens: string[]) {
  return itens.length <= 1 ? itens.join('') : `${itens.slice(0, -1).join(', ')} ou ${itens[itens.length - 1]}`
}

const faixa = (a: number, b: number) => (a === b ? `${a}` : `${a} a ${b}`)
const DIST_NIVEL = (a: Nivel, b: Nivel) => Math.abs(ORDEM_NIVEL[a] - ORDEM_NIVEL[b])

/** Onde dá para fazer o cardio, conforme o equipamento e as respostas da pessoa. */
export function opcoesDeCardio(perfil: Pick<Perfil, 'equipamentos' | 'cardioOnde' | 'nivel'>): string[] {
  const op: string[] = []
  const eq = perfil.equipamentos
  if (eq.includes('esteira')) op.push('caminhada ou corrida leve na esteira')
  if (eq.includes('bicicleta')) op.push('bicicleta ergométrica')
  if (eq.includes('maquina')) op.push('elíptico')
  if (eq.includes('remo')) op.push('remo ergométrico')
  for (const o of perfil.cardioOnde ?? []) {
    if (o === 'parque') op.push('caminhada ou corrida no parque')
    if (o === 'natacao') op.push('natação')
    if (o === 'bicicleta' && !op.includes('bicicleta ergométrica')) op.push('pedalada')
  }
  if (!op.length) op.push('caminhada ou corrida leve ao ar livre')
  return [...new Set(op)]
}

export interface OpcoesPlano {
  /** Tipo de treino escolhido. Sem escolha, vale o do perfil ou o recomendado. */
  tipo?: TipoTreino
  /** Exercícios favoritos: desempatam a escolha. */
  favoritos?: string[]
  /**
   * Modelo para o montador: a pessoa vai editar e o treino será dela. O limite de nível dos tipos
   * não vale aqui (quem está começando pode montar um A/B/Pernas), mas os exercícios seguem o nível.
   */
  modelo?: boolean
}

export function montarPlano(perfil: Perfil, biblioteca: ExercicioBase[], hoje = new Date(), opcoes: OpcoesPlano = {}): Plano {
  const aval = avaliar(perfil, hoje)
  if (!aval.liberado) throw new Error('Treino não liberado para este perfil')
  const nivel = perfil.nivel
  const p = prescricao(perfil.objetivo, nivel)
  const permitidos = poolDoPerfil(perfil, biblioteca)
  const porId = new Map(permitidos.map((e) => [e.id, e]))
  const ex = (id: string) => porId.get(id)!
  const unilaterais = new Set(permitidos.filter((e) => e.unilateral).map((e) => e.id))
  const favoritos = new Set(opcoes.favoritos ?? [])
  const orcamento = perfil.minutosPorTreino * 60
  const aquec = TEMPO.aquecimentoMinutos
  const cabe = (itens: ItemTreino[], hiit?: BlocoHiit) => duracaoDia(itens, hiit, aquec, unilaterais) <= orcamento
  const novoItem = (e: ExercicioBase) => item(e, p, nivel)
  const temCargaNoPerfil = permitidos.some((e) => e.resistencia === 'carga')
  const avisos: string[] = []
  const comPadrao = (padroes: Padrao[]) => permitidos.filter((e) => padroes.includes(e.padrao))

  // 1. Tipo de treino: o escolhido, se couber nos dias e no nível; senão, o recomendado.
  const n = Math.min(6, Math.max(2, perfil.diasPorSemana))
  const rec = recomendar(perfil)
  let tipo = opcoes.tipo ?? perfil.tipoTreino ?? rec.tipo
  let enc = encaixe(tipo, nivel, n)
  if (!enc.ok && opcoes.modelo && enc.motivo === 'nivel') {
    const livre = encaixe(tipo, 'avancado', n)
    if (livre.ok) enc = livre
  }
  if (!enc.ok) {
    avisos.push(`O tipo ${infoTipo(tipo).nome.toLowerCase()} não combina com ${n} dias no seu nível, então o treino ficou como ${infoTipo(rec.tipo).nome.toLowerCase()}.`)
    tipo = rec.tipo
    enc = encaixe(tipo, nivel, n)
  }
  let nForca = enc.ok ? enc.forca : Math.min(3, n)
  // Uma divisão só faz sentido se cada dia tiver pelo menos 2 exercícios do seu padrão.
  const focoServe = (f: FocoForca) => {
    const vagas = vagasDoFoco(f, 0)
    const primeiro = vagas[0]
    return comPadrao(primeiro.padroes).length >= 1 && comPadrao([...new Set(vagas.flatMap((v) => v.padroes))]).length >= 2
  }
  if (!tipo.startsWith('corpo-inteiro') && !focosDoTipo(tipo, nForca).every(focoServe)) {
    const antes = infoTipo(tipo).nome
    nForca = Math.min(3, n)
    tipo = n > nForca ? 'corpo-inteiro-cardio' : 'corpo-inteiro'
    avisos.push(`Com os exercícios disponíveis para o seu equipamento, não dá para montar ${antes.toLowerCase()}. O treino fica em corpo inteiro: ${nForca} dias de força${n > nForca ? ` e ${n - nForca} de cardio` : ''}.`)
  }
  const nCardio = n - nForca
  const ehCorpoInteiro = tipo === 'corpo-inteiro' || tipo === 'corpo-inteiro-cardio'

  // 2. Em que dias cai a força. Corpo inteiro nunca em dias seguidos.
  const semana = DIAS_DA_SEMANA[n]
  const forcaDias = escolherDiasForca(semana, nForca, !ehCorpoInteiro && FORCA.permiteDiasSeguidos[nivel])
  const focos = focosDoTipo(tipo, nForca)

  // 3. Dias de força, um por vez, na ordem da semana.
  const usos = new Map<string, number>()
  const usar = (id: string, d = 1) => usos.set(id, (usos.get(id) ?? 0) + d)
  let repetiuPorFalta = false
  const soComplementar = new Map<Padrao, string>()
  const dias: DiaTreino[] = []
  const contaPadrao = (padrao: Padrao) => dias.reduce((t, d) => t + d.itens.filter((i) => ex(i.exercicioId).padrao === padrao).length, 0)
  let vezCI = 0

  forcaDias.forEach((diaSemana, k) => {
    const foco = focos[k]
    const anterior = dias.find((d) => vizinhos(d.diaSemana, diaSemana))
    const principaisVizinhos = new Set(anterior?.itens.map((i) => i.exercicioId).filter((id) => ex(id).papel === 'principal') ?? [])
    const naOrdem = vagasDoFoco(foco, foco === 'corpo-inteiro' ? vezCI++ : 0)
    // Pouco tempo: os padrões que ainda faltam na semana vêm primeiro. No fim, o dia volta à ordem natural.
    const essenciais = naOrdem.filter((v) => v.essencial).sort((a, b) => contaPadrao(a.padroes[0]) - contaPadrao(b.padroes[0]))
    const vagas = [...essenciais, ...naOrdem.filter((v) => !v.essencial)]
    const posicao = new Map<string, number>()
    const itens: ItemTreino[] = []
    const escolher = (vaga: Vaga): ExercicioBase | undefined => {
      const noDia = itens.map((i) => i.exercicioId)
      const doPadrao = comPadrao(vaga.padroes).filter((e) => !noDia.includes(e.id))
      let cands = vaga.papel === 'qualquer' ? doPadrao : doPadrao.filter((e) => e.papel === vaga.papel)
      if (!cands.length && vaga.papel === 'principal' && vaga.essencial) {
        // O equipamento só permite complementar neste padrão: usa e avisa.
        cands = doPadrao
        if (cands.length && !comPadrao(vaga.padroes).some((e) => e.papel === 'principal')) soComplementar.set(vaga.padroes[0], cands[0].id)
      }
      if (!cands.length) return undefined
      if (vaga.regioes) {
        const daRegiao = cands.filter((e) => vaga.regioes!.includes(e.regiao))
        if (daRegiao.length) cands = daRegiao
      }
      const vizinho = (e: ExercicioBase) => e.papel === 'principal' && principaisVizinhos.has(e.id)
      const nota = (e: ExercicioBase) =>
        (vizinho(e) ? 100 : 0) + (usos.get(e.id) ?? 0) * 10 + DIST_NIVEL(e.nivel, nivel) +
        (temCargaNoPerfil && e.resistencia === 'corpo' ? 2 : 0) - (favoritos.has(e.id) ? 3 : 0)
      const ordem = [...cands].sort((a, b) => nota(a) - nota(b) || a.id.localeCompare(b.id))
      const escolhido = ordem[0]
      if ((usos.get(escolhido.id) ?? 0) > 0 && cands.every((e) => (usos.get(e.id) ?? 0) > 0 || vizinho(e))) repetiuPorFalta = true
      return escolhido
    }
    const tentar = (e: ExercicioBase, essencial: boolean) => {
      if (itens.length >= FORCA.maxExercicios[nivel]) return false
      const novo = novoItem(e)
      const minimo = essencial ? Math.min(2, novo.series) : novo.series
      for (let series = novo.series; series >= minimo; series--) {
        if (cabe([...itens, { ...novo, series }])) { itens.push({ ...novo, series }); return true }
      }
      // Essencial que não coube: todos os exercícios do dia ficam com 2 séries.
      if (essencial && itens.some((i) => i.series > 2)) {
        const menor = [...itens.map((i) => ({ ...i, series: Math.min(2, i.series) })), { ...novo, series: minimo }]
        if (cabe(menor)) { itens.splice(0, itens.length, ...menor); return true }
      }
      // Treino curto: o padrão que falta entra com 1 série, para o dia não ficar sem ele.
      if (essencial) {
        const curto = [...itens.map((i) => ({ ...i, series: Math.min(2, i.series) })), { ...novo, series: 1 }]
        if (cabe(curto)) { itens.splice(0, itens.length, ...curto); return true }
      }
      return false
    }
    // Os complementares só entram se todos os essenciais (que existem no equipamento) couberam.
    let faltouEssencial = false
    for (const vaga of vagas) {
      if (!vaga.essencial && faltouEssencial) continue
      const e = escolher(vaga)
      if (e && tentar(e, !!vaga.essencial)) { usar(e.id); posicao.set(e.id, naOrdem.indexOf(vaga)) }
      else if (e && vaga.essencial) faltouEssencial = true
    }
    itens.sort((a, b) => (posicao.get(a.exercicioId) ?? 99) - (posicao.get(b.exercicioId) ?? 99))
    // Pouquíssimo tempo: pelo menos dois exercícios, com menos séries.
    if (itens.length < 2) {
      const extras = vagas.map((v) => escolher(v)).filter((e): e is ExercicioBase => !!e && !itens.some((i) => i.exercicioId === e.id))
      for (const e of extras) {
        if (itens.length >= 2) break
        itens.push({ ...novoItem(e), series: 2 })
        usar(e.id)
      }
      if (!cabe(itens)) itens.forEach((i) => { i.series = 1 })
      while (itens.length > 1 && !cabe(itens)) usar(itens.pop()!.exercicioId, -1)
    }
    dias.push({ id: `m${diaSemana}`, nome: '', tipo: 'forca', foco, diaSemana, itens, aquecimento: aquec, minutosEstimados: 0 })
  })

  // 4. Equilíbrio da semana: joelho, quadril, empurrar, puxar e core aparecem, ou a falta é dita na tela.
  const padraoNaSemana = (padrao: Padrao) => contaPadrao(padrao)
  /** Pode sair sem deixar um padrão da semana de fora nem tirar o essencial do dia. */
  const podeSair = (d: DiaTreino, id: string) => {
    const pd = ex(id).padrao
    if (PADROES_DA_SEMANA.includes(pd) && padraoNaSemana(pd) <= 1) return false
    const essenciais = vagasDoFoco(d.foco as FocoForca, 0).filter((v) => v.essencial).map((v) => v.padroes[0])
    return !(essenciais.includes(pd) && d.itens.filter((i) => ex(i.exercicioId).padrao === pd).length <= 1)
  }
  for (const padrao of PADROES_DA_SEMANA) {
    const lista = comPadrao([padrao])
    if (!lista.length) { avisos.push(FALTA_GRUPO[padrao]); continue }
    if (padraoNaSemana(padrao)) continue
    const aceitam = dias.filter((d) => vagasDoFoco(d.foco as FocoForca, 0).some((v) => v.padroes.includes(padrao)))
    const candidato = [...lista].sort((a, b) => (usos.get(a.id) ?? 0) - (usos.get(b.id) ?? 0) || Number(b.papel === 'principal') - Number(a.papel === 'principal') || a.id.localeCompare(b.id))[0]
    const novo = novoItem(candidato)
    let colocado = false
    for (const d of aceitam) {
      if (d.itens.length < FORCA.maxExercicios[nivel] && cabe([...d.itens, novo])) { d.itens.push(novo); colocado = true; break }
      const pos = [...d.itens.keys()].reverse().find((j) => podeSair(d, d.itens[j].exercicioId))
      if (pos !== undefined && cabe(d.itens.map((i, j) => (j === pos ? novo : i)))) {
        usar(d.itens[pos].exercicioId, -1)
        d.itens[pos] = novo
        colocado = true
        break
      }
    }
    // Último recurso: entra com menos séries no lugar de um exercício que pode sair, e o dia encolhe até caber.
    for (const d of colocado ? [] : aceitam) {
      const pos = [...d.itens.keys()].reverse().find((j) => podeSair(d, d.itens[j].exercicioId))
      if (pos === undefined) continue
      usar(d.itens[pos].exercicioId, -1)
      d.itens[pos] = { ...novo, series: Math.min(2, novo.series) }
      for (let j = d.itens.length - 1; j >= 0 && !cabe(d.itens); j--) {
        if (j !== pos && podeSair(d, d.itens[j].exercicioId) && d.itens.length > 2) d.itens.splice(j, 1)
      }
      if (!cabe(d.itens)) d.itens = d.itens.map((i) => ({ ...i, series: 1 }))
      colocado = true
      break
    }
    // O abdômen não tira um padrão principal de um dia: com pouco tempo, entra com menos séries nos outros, ou vira aviso.
    if (!colocado && padrao === 'core') {
      for (const d of dias) {
        const tentativa = [...d.itens.map((i) => ({ ...i, series: Math.min(2, i.series) })), { ...novo, series: Math.min(2, novo.series) }]
        if (d.itens.length < FORCA.maxExercicios[nivel] && cabe(tentativa)) { d.itens = tentativa; colocado = true; break }
      }
      if (!colocado) avisos.push(SEM_TEMPO_CORE(perfil.minutosPorTreino))
    }
    if (colocado) usar(candidato.id)
  }
  for (const [padrao, id] of soComplementar) {
    if (dias.some((d) => d.itens.some((i) => i.exercicioId === id))) {
      avisos.push(`Para ${NOME_PADRAO[padrao]}, o seu equipamento só permite um exercício complementar: ${ex(id).nome}.`)
    }
  }

  // 5. Dias de cardio completam a semana.
  const minutosCardio = Math.min(DIA_CARDIO.minutos[nivel], perfil.minutosPorTreino)
  const textoCardio = `${minutosCardio} minutos de cardio ${DIA_CARDIO.ritmo}: ${listaComOu(opcoesDeCardio(perfil))}. No fim, alongue com calma.`
  for (const diaSemana of semana.filter((d) => !forcaDias.includes(d))) {
    dias.push({
      id: `m${diaSemana}`, nome: 'Cardio', tipo: 'cardio', foco: 'cardio', diaSemana, itens: [], aquecimento: 0,
      atividade: textoCardio, minutosEstimados: 0,
    })
  }
  dias.sort((a, b) => a.diaSemana - b.diaSemana)

  // 6. HIIT: limite por nível, nunca em dias seguidos; iniciante só sem saltos.
  if (p.hiit) {
    const cardio = permitidos.filter((e) => e.grupo === 'cardio' && e.equipamento.length === 0)
    const baixo = cardio.filter((e) => e.impacto === 'baixo')
    const principal = HIIT.soBaixoImpacto[nivel] ? baixo[0] : (cardio.find((e) => e.impacto === 'alto') ?? baixo[0])
    if (!principal) {
      avisos.push(HIIT.soBaixoImpacto[nivel]
        ? 'Para começar, o HIIT precisa ser sem saltos, e essa versão ainda não está na biblioteca. Por enquanto, os dias de cardio cuidam do fôlego.'
        : 'Ainda não há exercício de HIIT para o seu equipamento.')
    } else {
      const semSalto = principal.impacto === 'baixo' ? undefined : baixo[0]?.id
      const cheio: BlocoHiit = { exercicioId: principal.id, ...(semSalto ? { exercicioSemSalto: semSalto } : {}), ...HIIT.blocos[nivel] }
      const ordem = [...dias.filter((d) => d.tipo === 'cardio'), ...dias.filter((d) => d.tipo === 'forca')]
      const comHiit: number[] = []
      for (const d of ordem) {
        if (comHiit.length >= HIIT.maxPorSemana[nivel]) break
        if (comHiit.some((x) => vizinhos(x, d.diaSemana))) continue
        const bloco = [cheio, { ...cheio, rodadas: HIIT.rodadasReduzidas }].find((b) => cabe(d.itens, b))
        if (!bloco) continue
        d.hiit = bloco
        if (d.tipo === 'cardio') {
          d.aquecimento = aquec
          d.atividade = 'HIIT curto. Depois, se quiser, caminhe alguns minutos para desacelerar.'
        }
        comHiit.push(d.diaSemana)
      }
    }
  }

  // 7. Nomes e tempos.
  const contaFoco: Record<string, number> = {}
  const totalFoco = (f: string) => dias.filter((d) => d.foco === f).length
  for (const d of dias) {
    if (d.tipo === 'forca') {
      const f = d.foco as FocoForca
      const k = (contaFoco[f] = (contaFoco[f] ?? -1) + 1)
      const base = NOME_DIA_FOCO[f]
      d.nome = f === 'corpo-inteiro' || f === 'superior' || f === 'inferior' ? `${base} ${LETRAS[k]}`
        : totalFoco(f) > 1 ? `${base} (${k + 1}ª vez)` : base
    }
    d.minutosEstimados = d.tipo === 'cardio' && !d.hiit
      ? minutosCardio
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

  // 8. Textos: por que ficou assim, divisão de dias e tempo real.
  const diasForca = dias.filter((d) => d.tipo === 'forca')
  const minutos = diasForca.map((d) => d.minutosEstimados)
  const [menor, maior] = [Math.min(...minutos), Math.max(...minutos)]
  const textoTempo = maior <= perfil.minutosPorTreino * TEMPO.fracaoParaAvisar
    ? `Seu treino leva cerca de ${faixa(menor, maior)} minutos, com ${aquec} de aquecimento. Você não precisa usar os ${perfil.minutosPorTreino} para começar bem.`
    : `Seu treino leva cerca de ${faixa(menor, maior)} minutos, com ${aquec} de aquecimento, dentro dos ${perfil.minutosPorTreino} que você escolheu.`

  const textoDias = nCardio > 0
    ? `Você escolheu ${n} dias. São ${nForca} de força e ${nCardio} de cardio${nivel === 'iniciante' ? ', porque o descanso entre os treinos de força faz parte do treino' : ''}.`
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
  const comoFica: Record<TipoTreino, string> = {
    'corpo-inteiro': 'cada dia de força trabalha o corpo inteiro, sem força em dias seguidos',
    'corpo-inteiro-cardio': `são ${nForca} dias de força para o corpo inteiro, sem força em dias seguidos, e ${nCardio} de cardio`,
    'superior-inferior': `os ${nForca} dias de força alternam a parte de cima e a parte de baixo do corpo, para cada grupo descansar`,
    abc: `cada dia de força trabalha um grupo: empurrar (peito, ombro e tríceps), puxar (costas e bíceps) e pernas${nForca === 6 ? ', duas vezes na semana' : ''}`,
    'ppl-ul': 'são três dias de A/B/Pernas e dois de superior e inferior, e cada músculo trabalha duas vezes na semana',
    abcde: 'cada dia trabalha um grupo: peito, costas, pernas, ombros e braços',
  }
  const motivo =
    `Como você quer ${TEXTO_OBJETIVO[perfil.objetivo]} e está no nível ${TEXTO_NIVEL[nivel]}, o seu treino é ${infoTipo(tipo).nome.toLowerCase()}: ` +
    comoFica[tipo] +
    `. São ${p.series} séries${reps.length ? ` de ${reps.join(' e ')}` : ''}, com ${p.descanso} segundos de descanso` +
    (nHiit === 1 ? ', e HIIT 1 vez na semana' : nHiit > 1 ? `, e HIIT ${nHiit} vezes na semana, em dias separados` : '') + '.'

  let cardio: string | undefined
  if (perfil.cardioMinutosSemana > 0) {
    const onde = perfil.cardioOnde.map((o) => TEXTO_CARDIO[o])
    cardio = `Cardio: ${perfil.cardioMinutosSemana} minutos por semana${onde.length ? `, ${listaComOu(onde)}` : ''}, nos dias de cardio ou depois do treino.`
  }

  return {
    id: 'malhai', origem: 'malhai', tipo, versao: VERSAO_REGRAS, criadoEm: hoje.toISOString(), dias, motivo, textoDias, textoTempo, avisos,
    // Só avisa se algum exercício de fato ficou em mais de um dia por falta de opção.
    avisoRepeticao: repetiuPorFalta && (() => {
      const ids = dias.filter((d) => d.tipo === 'forca').flatMap((d) => d.itens.map((i) => i.exercicioId))
      return new Set(ids).size < ids.length
    })(), cardio,
  }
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
