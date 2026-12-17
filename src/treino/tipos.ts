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
  /** Como a pessoa quer montar o treino. Perfis antigos não têm: contam como ajuda do Malhaí. */
  modo?: 'malhai' | 'proprio'
  /** Tipo de treino escolhido. Sem escolha, vale o recomendado. */
  tipoTreino?: TipoTreino
}

/** Tipos de treino que o Malhaí explica e monta. */
export type TipoTreino = 'corpo-inteiro' | 'corpo-inteiro-cardio' | 'superior-inferior' | 'abc' | 'ppl-ul' | 'abcde'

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
  /** Conjugado (bi-set) com o próximo exercício: alterna os dois e descansa só no fim da rodada. */
  conjugado?: boolean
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

/** "leve" só existe em registros antigos: os dias sem força agora são de cardio. */
export type TipoDia = 'forca' | 'cardio' | 'leve'
export type FocoForca = 'corpo-inteiro' | 'superior' | 'inferior' | 'empurrar' | 'puxar' | 'pernas' | 'peito' | 'costas' | 'ombros' | 'bracos' | 'livre'
export type FocoDia = FocoForca | 'cardio' | 'leve'

export interface DiaTreino {
  /** Identificador fixo do dia. O histórico aponta para ele, então reordenar ou apagar dias não bagunça o que já foi feito. */
  id: string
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

/** Quem montou o treino. Só o do Malhaí é refeito sozinho quando as regras mudam. */
export type OrigemPlano = 'malhai' | 'proprio' | 'personal'

export interface Plano {
  /** Identificador do treino salvo. Planos antigos não têm. */
  id?: string
  /** Nome que a pessoa dá ao treino (montador). */
  nomeTreino?: string
  /** Planos antigos não têm: contam como do Malhaí. */
  origem?: OrigemPlano
  /** Tipo de treino usado na montagem (planos do Malhaí e modelos). */
  tipo?: TipoTreino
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
  /** Exercícios com elástico: a força do elástico. */
  elastico?: 'leve' | 'medio' | 'forte'
  /** Máquina assistida: o peso de ajuda, em kg. Menos ajuda é evolução. */
  ajudaKg?: number
}

/** Treino em andamento, salvo a cada passo para continuar depois de recarregar. */
export interface Sessao {
  /** Dia do plano (id fixo). Sessões antigas só tinham diaIndice: são convertidas ao abrir o app. */
  diaId: string
  /** Posição do dia quando a sessão começou. Só para consulta: o que vale é o diaId. */
  diaIndice?: number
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
  /** Em bi-set: qual dos dois exercícios da dupla está na vez (0 ou 1). */
  vezNaDupla?: number
  /** Último timer que terminou, para a tela mostrar o fim com destaque. */
  fimTimer?: { tipo: 'descanso' | 'aquecimento' | 'serie'; em: number; visto?: number }
  /** Escolhas da execução que não são carga: força do elástico. */
  elasticos?: Record<string, 'leve' | 'medio' | 'forte'>
}

export interface RegistroTreino {
  data: string
  /** Dia do plano (id fixo). Registros antigos só tinham diaIndice: são convertidos ao abrir o app, sem perder nada. */
  diaId?: string
  /** Posição do dia quando o treino foi feito. Registros antigos usavam só isto. */
  diaIndice?: number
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

export type SomFim = 'sino' | 'apito' | 'buzina'
export type Volume = 'baixo' | 'medio' | 'alto'

export interface Preferencias {
  som: boolean
  vibracao: boolean
  /** Os campos abaixo vieram depois: preferências antigas não têm e usam o padrão. */
  somFim?: SomFim
  volume?: Volume
  contagem?: boolean
  voz?: boolean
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
