// Biblioteca de exercícios: cada exercício é só um arquivo de dados.
import type { Exercicio } from '../boneco/tipos'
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

export const EXERCICIOS: Exercicio[] = [
  agachamento, flexao, polichinelo, supino, remada, desenvolvimento, rosca, afundo, prancha, corrida,
] as Exercicio[]

export const porId = (id: string) => EXERCICIOS.find((e) => e.id === id)
