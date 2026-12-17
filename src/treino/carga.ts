// Qual campo de carga a execução mostra. Sai da resistência do exercício, não da lista de equipamentos.
import type { ExercicioBase } from '../boneco/tipos'

export type CampoCarga = 'carga' | 'ajuda' | 'elastico' | 'extra' | null

export function campoDeCarga(ex: Pick<ExercicioBase, 'resistencia' | 'medida' | 'grupo'>): CampoCarga {
  if (ex.resistencia === 'carga') return 'carga'
  if (ex.resistencia === 'maquina-assistida') return 'ajuda'
  if (ex.resistencia === 'elastico') return 'elastico'
  // Peso do corpo por repetições: carga extra opcional (colete, anilha). Cardio e séries por tempo, nada.
  if (ex.medida === 'repeticoes' && ex.grupo !== 'cardio') return 'extra'
  return null
}
