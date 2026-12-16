// Biblioteca de exercícios: cada exercício é só um arquivo de dados.
import type { Exercicio } from '../boneco/tipos'
import agachamento from './agachamento-barra.json'
import flexao from './flexao.json'
import polichinelo from './polichinelo.json'

export const EXERCICIOS: Exercicio[] = [agachamento, flexao, polichinelo] as Exercicio[]

export const porId = (id: string) => EXERCICIOS.find((e) => e.id === id)
