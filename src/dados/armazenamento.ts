// Único módulo que guarda dados. Hoje usa o localStorage do navegador; para trocar por
// PocketBase, basta reimplementar estas funções mantendo a mesma interface.
import type { Perfil, Plano, Preferencias, Progressao, RegistroAtividade, RegistroTreino, Revisao, SerieFeita, Sessao } from '../treino/tipos'

const PREFIXO = 'malhai:v1:'

export interface Dados {
  /** Respostas do formulário enquanto ele é preenchido. As de saúde não entram aqui. */
  rascunho: Partial<Perfil> & { etapa?: number }
  perfil: Perfil
  plano: Plano
  /** Motivo pelo qual o treino não foi montado (menor de idade ou saúde). */
  bloqueio: 'menor' | 'saude'
  sessao: Sessao
  historico: RegistroTreino[]
  preferencias: Preferencias
  /** Como foi cada exercício com versões (fácil, adequado, difícil) e a versão para a próxima vez. */
  progressao: Progressao
  /** As regras mudaram e o plano foi refeito: mostra o aviso até a pessoa fechar. */
  avisoNovoPlano: true | string
  /** Revisão do profissional em andamento. Fica só neste aparelho até o download. */
  revisao: Revisao
  /** Exercícios marcados com estrela. */
  favoritos: string[]
  /** Exercícios abertos por último (o mais recente primeiro). Também decide o que fica guardado offline. */
  abertos: string[]
  /** Atividades registradas (corrida, yoga…), que contam na semana. */
  atividades: RegistroAtividade[]
  /** Perguntas que aparecem uma vez só e já foram respondidas. */
  perguntas: Record<string, string>
  /** Treinos salvos (até 5). O ativo também fica em "plano". */
  treinos: Plano[]
  /** Última mudança no montador, para o botão Desfazer. */
  desfazer: Plano
}
type Chave = keyof Dados

const memoria = new Map<string, string>()
function armazem(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // Navegação privada pode bloquear o acesso.
  }
  return {
    getItem: (k) => memoria.get(k) ?? null,
    setItem: (k, v) => void memoria.set(k, v),
    removeItem: (k) => void memoria.delete(k),
  }
}

const ouvintes = new Set<() => void>()
const avisar = () => ouvintes.forEach((f) => f())

export function ouvir(f: () => void) {
  ouvintes.add(f)
  return () => void ouvintes.delete(f)
}

export function ler<K extends Chave>(chave: K): Dados[K] | null {
  const bruto = armazem().getItem(PREFIXO + chave)
  if (!bruto) return null
  try {
    return JSON.parse(bruto) as Dados[K]
  } catch {
    return null
  }
}

export function gravar<K extends Chave>(chave: K, valor: Dados[K]) {
  armazem().setItem(PREFIXO + chave, JSON.stringify(valor))
  avisar()
}

export function remover(chave: Chave) {
  armazem().removeItem(PREFIXO + chave)
  avisar()
}

const CHAVES: Chave[] = ['rascunho', 'perfil', 'plano', 'bloqueio', 'sessao', 'historico', 'preferencias', 'progressao', 'avisoNovoPlano', 'revisao', 'favoritos', 'abertos', 'atividades', 'perguntas', 'treinos', 'desfazer']

export function apagarTudo() {
  for (const c of CHAVES) armazem().removeItem(PREFIXO + c)
  avisar()
}

export const PREFERENCIAS_PADRAO: Preferencias = { som: true, vibracao: true }

export function registrarTreino(r: RegistroTreino) {
  gravar('historico', [...(ler('historico') ?? []), r])
}

/** Última carga registrada para um exercício, para mostrar na execução. esquerda: o outro lado, nos de um lado só. */
export function ultimaCarga(exercicioId: string, esquerda = false): number | undefined {
  const hist = ler('historico') ?? []
  const campo = esquerda ? 'cargaKgEsquerda' : 'cargaKg'
  for (let i = hist.length - 1; i >= 0; i--) {
    const series = hist[i].feitas.filter((f) => f.exercicioId === exercicioId && f[campo] !== undefined)
    if (series.length) return series[series.length - 1][campo]
  }
  return undefined
}

/** Último valor registrado de um campo da série (elástico ou peso de ajuda), para começar a próxima com ele. */
export function ultimoValor<C extends 'elastico' | 'ajudaKg'>(exercicioId: string, campo: C): SerieFeita[C] | undefined {
  const hist = ler('historico') ?? []
  for (let i = hist.length - 1; i >= 0; i--) {
    const series = hist[i].feitas.filter((f) => f.exercicioId === exercicioId && f[campo] !== undefined)
    if (series.length) return series[series.length - 1][campo]
  }
  return undefined
}

/** Guarda o exercício como aberto agora (no máximo 30). */
export function marcarAberto(id: string) {
  const atual = ler('abertos') ?? []
  if (atual[0] === id) return
  gravar('abertos', [id, ...atual.filter((x) => x !== id)].slice(0, 30))
}

export function alternarFavorito(id: string) {
  const atual = ler('favoritos') ?? []
  gravar('favoritos', atual.includes(id) ? atual.filter((x) => x !== id) : [...atual, id])
}
