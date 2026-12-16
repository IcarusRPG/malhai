// Tipos do perfil, do plano de treino e do treino em andamento.

export type Objetivo = 'perder-gordura' | 'ganhar-massa' | 'definir' | 'forca' | 'condicionamento' | 'saude'
export type Nivel = 'iniciante' | 'intermediario' | 'avancado'
export type Local = 'academia' | 'casa' | 'ar-livre'
export type EquipamentoDisponivel = 'barra' | 'banco' | 'halteres' | 'esteira'
export type LocalCardio = 'esteira' | 'parque' | 'bicicleta' | 'natacao' | 'corda'

export interface Saude {
  dorPeito: boolean
  cardiaco: boolean
  lesao: boolean
  gravidez: boolean
  outroMotivo: boolean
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
  saude: Saude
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
}

export interface BlocoHiit {
  exercicioId: string
  preparo: number
  esforco: number
  descanso: number
  rodadas: number
}

export interface DiaTreino {
  nome: string
  itens: ItemTreino[]
  hiit?: BlocoHiit
  minutosEstimados: number
}

export interface Plano {
  criadoEm: string
  dias: DiaTreino[]
  motivo: string
  avisoRepeticao: boolean
  cardio?: string
}

export interface SerieFeita {
  exercicioId: string
  serie: number
  repeticoes?: number
  segundos?: number
  cargaKg?: number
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
}

export interface RegistroTreino {
  data: string
  diaIndice: number
  nomeDia: string
  duracaoSeg: number
  feitas: SerieFeita[]
}

export interface Preferencias {
  som: boolean
  vibracao: boolean
}
