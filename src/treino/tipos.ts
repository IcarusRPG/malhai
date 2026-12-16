// Tipos do perfil, do plano de treino e do treino em andamento.

export type Objetivo = 'perder-gordura' | 'ganhar-massa' | 'definir' | 'forca' | 'condicionamento' | 'saude'
export type Nivel = 'iniciante' | 'intermediario' | 'avancado'
export type Local = 'academia' | 'casa' | 'ar-livre'
export type EquipamentoDisponivel = import('../catalogo').IdEquipamento
export type LocalCardio = 'esteira' | 'parque' | 'bicicleta' | 'natacao' | 'corda'

/** Respostas da triagem de saúde. Só existem enquanto o formulário está aberto: nunca são salvas. */
export interface Saude {
  dorPeito: boolean
  cardiaco: boolean
  lesao: boolean
  gravidez: boolean
  outroMotivo: boolean
}

/** O que fica salvo da triagem de saúde: o resultado, a data e a versão das perguntas. */
export interface Triagem {
  liberado: boolean
  /** AAAA-MM-DD */
  data: string
  versao: number
}

export interface Perfil {
  nome: string
  /** AAAA-MM-DD */
  nascimento: string
  alturaCm: number
  pesoKg: number
  sexo?: 'feminino' | 'masculino'
  objetivo: Objetivo
  nivel: Nivel
  local: Local
  equipamentos: EquipamentoDisponivel[]
  diasPorSemana: number
  minutosPorTreino: number
  cardioMinutosSemana: number
  cardioOnde: LocalCardio[]
  triagem: Triagem
}

export interface ItemTreino {
  exercicioId: string
  series: number
  /** Faixa de repetições, para exercícios por repetição. */
  repeticoes?: [number, number]
  /** Duração de cada série, para exercícios por tempo. */
  segundos?: number
  /** Descanso entre séries, em segundos. */
  descanso: number
  /** Exercício com o peso do corpo: faixa própria e orientação de parar com 2 sobrando. */
  pesoDoCorpo?: boolean
}

export interface BlocoHiit {
  exercicioId: string
  /** Versão sem saltos do mesmo bloco, quando existe. */
  exercicioSemSalto?: string
  preparo: number
  esforco: number
  descanso: number
  rodadas: number
}

export type TipoDia = 'forca' | 'leve'
export type FocoDia = 'corpo-inteiro' | 'superior' | 'inferior' | 'leve'

export interface DiaTreino {
  nome: string
  tipo: TipoDia
  foco: FocoDia
  /** Dia da semana sugerido: 0 = segunda, 6 = domingo. */
  diaSemana: number
  itens: ItemTreino[]
  hiit?: BlocoHiit
  /** Minutos de aquecimento no início (0 nos dias leves sem HIIT). */
  aquecimento: number
  /** Dias leves: o que fazer. */
  atividade?: string
  minutosEstimados: number
  /** Iniciante com 45 minutos ou mais: caminhada leve opcional no fim, em minutos. Não conta no tempo estimado. */
  caminhadaOpcional?: number
}

export interface Plano {
  /** Versão das regras que montaram o plano. */
  versao: number
  criadoEm: string
  dias: DiaTreino[]
  /** Por que o treino ficou assim. */
  motivo: string
  /** Explica a divisão entre dias de força e dias leves, quando há. */
  textoDias?: string
  /** Quanto tempo o treino leva de verdade. */
  textoTempo: string
  /** Faltas e limites que a pessoa precisa saber (ex.: sem exercício de costas). */
  avisos: string[]
  avisoRepeticao: boolean
  cardio?: string
}

export interface SerieFeita {
  exercicioId: string
  serie: number
  repeticoes?: number
  segundos?: number
  /** Carga em kg. Halteres: o peso de um halter. Um lado de cada vez: a carga do lado direito. */
  cargaKg?: number
  /** Um lado de cada vez: a carga do lado esquerdo. */
  cargaKgEsquerda?: number
}

/** Treino em andamento, salvo a cada passo para continuar depois de recarregar. */
export interface Sessao {
  diaIndice: number
  iniciadaEm: number
  itens: ItemTreino[]
  itemAtual: number
  serieAtual: number
  cargas: Record<string, number>
  feitas: SerieFeita[]
  /** Horário (ms) em que o descanso termina. */
  descansoAte?: number
  /** Série por tempo em andamento: horário de término (ms). */
  cronometroAte?: number
  /** Aquecimento antes do primeiro exercício. Sessões antigas não têm: contam como feito. */
  aquecimento?: 'pendente' | 'feito'
  aquecimentoAte?: number
  hiitFeito?: boolean
}

export interface RegistroTreino {
  data: string
  diaIndice: number
  nomeDia: string
  /** Registros antigos não têm: contam como força. */
  tipo?: TipoDia
  hiit?: boolean
  duracaoSeg: number
  feitas: SerieFeita[]
}

export type Sensacao = 'facil' | 'adequado' | 'dificil'

/** Resposta depois do treino e a versão sugerida para a próxima vez, por família de exercício. */
export interface Progressao {
  [familia: string]: { exercicioId: string; sensacao: Sensacao; data: string }
}

export interface Preferencias {
  som: boolean
  vibracao: boolean
}

/** Revisão de um profissional: parecer por exercício e comentários sobre os limites. */
export interface Revisao {
  nome: string
  cref: string
  exercicios: Record<string, { parecer?: 'aprovado' | 'ajuste'; comentario: string }>
  limites: Record<string, string>
}

/** Atividade registrada à mão: corrida, natação, yoga e outras. */
export interface RegistroAtividade {
  atividadeId: string
  /** AAAA-MM-DD */
  data: string
  minutos: number
  km?: number
}
