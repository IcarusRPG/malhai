// Tipos do motor do boneco e do formato de dados dos exercícios.

export type Vec = [number, number]
/**
 * "frontal-sentado": de frente, sentado, com a coxa vindo na direção de quem olha (desenhada mais curta).
 * "costas": visto por trás, com os músculos das costas. O desenho é o mesmo da frontal (o boneco é
 * simétrico), só muda o que aparece destacado. Por isso o lado D continua à esquerda da tela.
 * "costas-sentado": por trás e sentado, com a coxa indo para longe de quem olha (curta).
 * "costas-ajoelhado": por trás e de joelhos, com a canela vindo na direção de quem olha (curta).
 */
export type Vista = 'lateral' | 'frontal' | 'frontal-sentado' | 'costas' | 'costas-sentado' | 'costas-ajoelhado'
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

export type JuntaAlvo = 'tornozeloE' | 'tornozeloD' | 'punhoE' | 'punhoD'

export interface Pose {
  /** Posição da junta raiz (por padrão, o quadril). */
  raiz?: Vec
  angulos?: Partial<Record<ParametroAngulo, number>>
  /** Onde um tornozelo ou punho deve estar nesta pose (resolvido por cinemática inversa). */
  alvos?: Partial<Record<JuntaAlvo, Vec>>
}

/** Pontos que não podem se mover durante a animação. */
export type PontoFixo =
  | 'pe-esquerdo' | 'pe-direito'
  | 'ponta-pe-esquerdo' | 'ponta-pe-direito'
  | 'mao-esquerda' | 'mao-direita'

export type TipoEquipamento = 'barra' | 'halteres' | 'banco' | 'esteira' | 'polia' | 'parede' | 'maquina'

/**
 * Ponto de uma peça de máquina: fixo na cena ou preso a uma junta, com deslocamento opcional.
 * Com "eixo", o deslocamento gira junto com o osso: x vai da junta para o eixo, y é perpendicular.
 */
export type PontoPeca = Vec | { junta: Junta; desloc?: Vec; eixo?: Junta }

/**
 * Peça de máquina: uma barra (de → ate) ou um círculo (só "de"), com raio.
 * "claro" é a parte que a pessoa toca (estofado, pegador, peso), "escuro" a estrutura, "cabo" um cabo fino.
 */
export interface PecaMaquina {
  de: PontoPeca
  ate?: PontoPeca
  r: number
  cor?: 'claro' | 'escuro' | 'cabo' | 'vazio'
}

export interface Equipamento {
  tipo: TipoEquipamento
  /** "costas": no alto das costas. "maos": segue as mãos. "chao": parado no lugar indicado em pos. */
  presoEm: 'costas' | 'maos' | 'chao'
  /** Se verdadeiro, as mãos são levadas até o equipamento por cinemática inversa. */
  maosNoEquipamento?: boolean
  /** Posição do equipamento parado (banco, esteira). */
  pos?: Vec
  /** Raio do anilho na vista lateral. */
  raio?: number
  /** Halter em uma mão só (exercícios de um lado). */
  lado?: Lado
  /** Polia: topo do assento e do apoio dos joelhos (máquina sentada). */
  assento?: Vec
  apoioJoelhos?: Vec
  /** Máquina: peças fixas e peças que acompanham as juntas. */
  pecas?: PecaMaquina[]
  /** Máquina desenhada na frente do corpo (ex.: kettlebell nas mãos, rolo sobre a canela). */
  naFrente?: boolean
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
  /** Altura (y) da superfície onde os pés pisam, se não for o chão (ex.: a lona da esteira). */
  superficie?: number
  /**
   * Vista lateral: desenha o braço da frente atrás do tronco (mãos afastadas na barra, como no agachamento).
   * Vista de costas: desenha os dois braços atrás do tronco (mãos à frente do corpo, como na pegada fechada).
   */
  bracoAtras?: boolean
  dobra?: Partial<Record<'cotoveloE' | 'cotoveloD' | 'joelhoE' | 'joelhoD', RegraDobra>>
}

export type Musculo =
  | 'quadriceps' | 'gluteos' | 'posterior-coxa' | 'panturrilha'
  | 'core' | 'lombar' | 'peitoral' | 'dorsais' | 'trapezio'
  | 'ombros' | 'biceps' | 'triceps' | 'antebraco'
  | 'adutores' | 'abdutores' | 'pescoco'

/** Grupo para montar o treino. "puxar" é só costas; bíceps fica em "bracos". */
export type GrupoTreino = 'inferior' | 'empurrar' | 'puxar' | 'bracos' | 'core' | 'cardio'
export type EquipamentoExercicio = import('../catalogo').IdEquipamento

/** O que as regras de montagem precisam saber de um exercício (com ou sem animação). */
export interface ExercicioBase {
  id: string
  nome: string
  modalidade: 'musculacao' | 'calistenia' | 'cardio' | 'hiit'
  grupo: GrupoTreino
  nivel: 'iniciante' | 'intermediario' | 'avancado'
  equipamento: EquipamentoExercicio[]
  musculosPrincipais: Musculo[]
  musculosSecundarios: Musculo[]
  medida: 'repeticoes' | 'segundos'
  alternativas: string[]
  /** Exercícios de cardio: "alto" tem saltos, "baixo" não tem. */
  impacto?: 'alto' | 'baixo'
  /** Versões do mesmo movimento, da mais fácil (ordem 1) à mais difícil. */
  progressao?: { familia: string; ordem: number }
  /** Feito um lado de cada vez. */
  unilateral?: boolean
  /** Cadastrado para as regras, mas ainda sem animação e instruções: não aparece para o usuário. */
  semAnimacao?: boolean
  /** Padrão de movimento, papel e resistência: vêm do catálogo (preenchidos em exercicios/index.ts). */
  padrao: Padrao
  papel: Papel
  resistencia: Resistencia
  /** Grupo muscular principal do catálogo (Peito, Ombros, Costas...). */
  regiao: string
}

/** Padrão de movimento usado na montagem. Os quatro principais são joelho, quadril, empurrar e puxar. */
export type Padrao = 'joelho' | 'quadril' | 'empurrar' | 'puxar' | 'core' | 'bracos' | 'panturrilha' | 'cardio' | 'outro'
export type Papel = 'principal' | 'complementar'
/** De onde vem a resistência: decide a faixa de repetições e o campo de carga na execução. */
export type Resistencia = 'corpo' | 'carga' | 'elastico' | 'maquina-assistida'

export interface Exercicio extends ExercicioBase {
  vista: Vista
  passos: string[]
  errosComuns: string[]
  /** Uma frase útil, no bloco "Dica". */
  dica: string
  revisado: boolean
  animacao: Animacao
  /** Vídeo 3D e imagem parada. Quando existe, substitui o boneco desenhado. */
  midia?: Midia
  /** Escondido da biblioteca: o desenho ainda confunde mais do que ensina. Diz o motivo. */
  escondido?: string
}

/** Vídeo 3D de um exercício. Os caminhos são relativos à pasta publicada. */
export interface Midia {
  video: string
  imagem: string
  alt: string
  origem: string
  licenca: string
  /** Estrutura pronta para outros corpos (hoje só há o masculino). */
  corpo?: 'masculino' | 'feminino'
}

/** Posição de cada junta em um instante. */
export type Posicoes = Record<Junta, Vec>

export interface EquipamentoNoQuadro {
  tipo: TipoEquipamento
  pos: Vec
  raio?: number
  /** Parado no chão (desenhado atrás do corpo) ou preso ao corpo. */
  parado: boolean
  /** Polia: onde a mão segura a pegada, quanto a pilha de pesos subiu e o assento. */
  pegada?: Vec
  curso?: number
  assento?: Vec
  apoioJoelhos?: Vec
  pecas?: { a: Vec; b?: Vec; r: number; cor: NonNullable<PecaMaquina['cor']> }[]
  naFrente?: boolean
}

export interface Quadro {
  posicoes: Posicoes
  angulos: Record<string, number>
  equipamentos: EquipamentoNoQuadro[]
  /** Posição no caminho das poses (0 a 1), usada para animar a lona da esteira. */
  fase: number
}
