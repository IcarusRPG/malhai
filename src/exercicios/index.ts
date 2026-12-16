// Biblioteca de exercícios: cada exercício é só um arquivo de dados.
import type { Exercicio, ExercicioBase } from '../boneco/tipos'
import agachamento from './agachamento-barra.json'
import flexao from './flexao.json'
import polichinelo from './polichinelo.json'
import supino from './supino-reto.json'
import remada from './remada-curvada.json'
import desenvolvimento from './desenvolvimento-halteres.json'
import rosca from './rosca-direta.json'
import afundo from './afundo.json'
import prancha from './prancha.json'
import corrida from './corrida-esteira.json'
import agachamentoLivre from './agachamento-livre.json'
import elevacaoQuadril from './elevacao-quadril.json'
import terraRomeno from './terra-romeno-halteres.json'
import remadaUnilateral from './remada-unilateral-halter.json'
import puxada from './puxada-polia.json'
import flexaoParede from './flexao-parede.json'
import flexaoJoelhos from './flexao-joelhos.json'
import abdominal from './abdominal-curto.json'
import marcha from './marcha-joelhos-altos.json'
import polichineloSemSalto from './polichinelo-sem-salto.json'

export const EXERCICIOS: Exercicio[] = [
  agachamento, agachamentoLivre, afundo, elevacaoQuadril, terraRomeno,
  supino, flexaoParede, flexaoJoelhos, flexao, desenvolvimento,
  remada, remadaUnilateral, puxada, rosca,
  prancha, abdominal,
  corrida, polichinelo, polichineloSemSalto, marcha,
] as Exercicio[]

export const porId = (id: string) => EXERCICIOS.find((e) => e.id === id)

/** Biblioteca usada pelas regras de montagem (hoje, todos os exercícios têm animação). */
export const CATALOGO_REGRAS: ExercicioBase[] = EXERCICIOS

/** Os 10 exercícios da primeira versão, para conferir que as regras também funcionam com pouca variedade. */
export const PRIMEIROS_DEZ = ['agachamento-barra', 'flexao', 'polichinelo', 'supino-reto', 'remada-curvada',
  'desenvolvimento-halteres', 'rosca-direta', 'afundo', 'prancha', 'corrida-esteira']
