// Tipos do motor do boneco e do formato de dados dos exercícios.

export type Vec = [number, number]
export type Vista = 'lateral' | 'frontal'
export type Lado = 'E' | 'D'

/** Articulações do esqueleto. E = lado esquerdo da pessoa, D = lado direito. */
export type Junta =
  | 'quadril'
  | 'coluna'
  | 'pescoco'
  | 'cabeca'
  | 'ombroE' | 'ombroD'
  | 'cotoveloE' | 'cotoveloD'
  | 'punhoE' | 'punhoD'
  | 'maoE' | 'maoD'
  | 'quadrilE' | 'quadrilD'
  | 'joelhoE' | 'joelhoD'
  | 'tornozeloE' | 'tornozeloD'
  | 'pontaPeE' | 'pontaPeD'

/**
 * Ângulos de uma pose, em graus, no sistema do SVG:
 * 0 = para a direita, 90 = para baixo, -90 = para cima.
 * Cada ângulo é a direção absoluta do osso, da articulação de origem para a de destino.
 * Chaves sem lado (ex.: "coxa") valem para os dois lados.
 */
export type ParametroAngulo =
  | 'tronco' | 'torax' | 'cabeca'
  | 'braco' | 'antebraco' | 'mao' | 'coxa' | 'canela' | 'pe'
  | 'bracoE' | 'bracoD' | 'antebracoE' | 'antebracoD' | 'maoE' | 'maoD'
  | 'coxaE' | 'coxaD' | 'canelaE' | 'canelaD' | 'peE' | 'peD'

export interface Pose {
  /** Posição da junta raiz (por padrão, o quadril). */
  raiz?: Vec
  angulos?: Partial<Record<ParametroAngulo, number>>
}

/** Pontos que não podem se mover durante a animação. */
export type PontoFixo =
  | 'pe-esquerdo' | 'pe-direito'
  | 'ponta-pe-esquerdo' | 'ponta-pe-direito'
  | 'mao-esquerda' | 'mao-direita'

export type TipoEquipamento = 'barra'

export interface Equipamento {
  tipo: TipoEquipamento
  /** "costas": apoiado no alto das costas. "maos": segue o meio das mãos. */
  presoEm: 'costas' | 'maos'
  /** Se verdadeiro, as mãos são levadas até o equipamento por cinemática inversa. */
  maosNoEquipamento?: boolean
}

/**
 * Para que lado cada cotovelo e joelho pode dobrar.
 * "natural" usa a regra anatômica da vista. "tras-baixo" é para o braço aberto para o lado
 * (como segurar a barra nas costas): a vista lateral mostra só a projeção, então o cotovelo
 * precisa ficar atrás e abaixo do ombro.
 */
export type RegraDobra = 'natural' | 'tras-baixo'

export interface Tempos {
  descida?: number
  pausa?: number
  subida?: number
  pausaInicial?: number
  /** Duração de uma volta no modo "ciclo". */
  ciclo?: number
}

export interface Animacao {
  modo: 'ida-e-volta' | 'ciclo'
  /** Junta a partir da qual o corpo é montado. Padrão: quadril. */
  raiz?: Junta
  fixos: PontoFixo[]
  /** Posição dos pontos fixos (tornozelo ou punho). Sem isso, vale a posição na primeira pose. */
  apoios?: Partial<Record<PontoFixo, Vec>>
  poses: Pose[]
  tempos: Tempos
  equipamentos?: Equipamento[]
  dobra?: Partial<Record<'cotoveloE' | 'cotoveloD' | 'joelhoE' | 'joelhoD', RegraDobra>>
}

export type Musculo =
  | 'quadriceps' | 'gluteos' | 'posterior-coxa' | 'panturrilha'
  | 'core' | 'lombar' | 'peitoral' | 'dorsais' | 'trapezio'
  | 'ombros' | 'biceps' | 'triceps' | 'antebraco'

export interface Exercicio {
  id: string
  nome: string
  modalidade: 'musculacao' | 'calistenia' | 'cardio' | 'hiit'
  nivel: 'iniciante' | 'intermediario' | 'avancado'
  vista: Vista
  equipamento: string[]
  musculosPrincipais: Musculo[]
  musculosSecundarios: Musculo[]
  medida: 'repeticoes' | 'segundos'
  passos: string[]
  errosComuns: string[]
  alternativas: string[]
  revisado: boolean
  animacao: Animacao
}

/** Posição de cada junta em um instante. */
export type Posicoes = Record<Junta, Vec>

export interface Quadro {
  posicoes: Posicoes
  angulos: Record<string, number>
  equipamentos: { tipo: TipoEquipamento; pos: Vec }[]
}
