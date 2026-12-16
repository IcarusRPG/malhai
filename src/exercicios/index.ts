// Exercícios prontos: cada um é um arquivo de dados com instruções e animação.
// O catálogo (../catalogo) é a lista oficial; daqui sai só o que já pode aparecer para o usuário.
import type { Exercicio, ExercicioBase } from '../boneco/tipos'
import { GRUPOS_QUE_PUXAM, itemDoCatalogo, type ItemCatalogo } from '../catalogo'

const arquivos = import.meta.glob<Exercicio>('./*.json', { eager: true, import: 'default' })

/** Instruções completas: 5 a 8 passos, 3 ou 4 erros, dica e músculos. */
export function instrucoesCompletas(e: Exercicio): boolean {
  return e.passos.length >= 5 && e.passos.length <= 8 && e.errosComuns.length >= 3 && e.errosComuns.length <= 4 &&
    !!e.dica?.trim() && e.musculosPrincipais.length > 0
}

/** Animação pronta: o boneco atual ou um vídeo 3D já aprovado. */
export const temAnimacao = (e: Exercicio) => !!e.midia || e.animacao?.poses?.length > 0

/** Exercício completo, com o que vem do catálogo. */
export type ExercicioPronto = Exercicio & { catalogo: ItemCatalogo }

/** Todos os arquivos de exercício, prontos ou não (para a página de progresso). */
export const TODOS: ExercicioPronto[] = Object.values(arquivos)
  .map((e) => ({ ...e, catalogo: itemDoCatalogo(e.id)! }))
  .filter((e) => e.catalogo)
  .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

/** O que aparece para o usuário: está no catálogo, tem animação e instruções completas. */
export const EXERCICIOS: ExercicioPronto[] = TODOS.filter((e) => e.catalogo.tipo === 'exercicio' && temAnimacao(e) && instrucoesCompletas(e))

/** Arquivos de exercício que não estão no catálogo (deve ficar vazio). */
export const FORA_DO_CATALOGO = Object.values(arquivos).filter((e) => !itemDoCatalogo(e.id)).map((e) => e.id)

const POR_ID = new Map(EXERCICIOS.map((e) => [e.id, e]))
export const porId = (id: string) => POR_ID.get(id)

/** Biblioteca do gerador: só o que o catálogo libera para sugestão. Puxar conta só costas e dorsais. */
export const CATALOGO_REGRAS: ExercicioBase[] = EXERCICIOS
  .filter((e) => e.catalogo.noGerador)
  .map((e) => (e.grupo === 'puxar' && !GRUPOS_QUE_PUXAM.includes(e.catalogo.grupoPrincipal) ? { ...e, grupo: 'bracos' as const } : e))

/** Os 10 exercícios da primeira versão, para conferir que as regras também funcionam com pouca variedade. */
export const PRIMEIROS_DEZ = ['agachamento-barra', 'flexao', 'polichinelo', 'supino-reto', 'remada-curvada',
  'desenvolvimento-halteres', 'rosca-direta', 'afundo', 'prancha', 'corrida-esteira']
