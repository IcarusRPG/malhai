// Versão de cada exercício para o próximo treino, a partir do que a pessoa respondeu no último.
import { EXERCICIOS } from '../exercicios'
import { exerciciosPermitidos } from '../treino/regras'
import type { Perfil, Progressao } from '../treino/tipos'

/** Mapa "exercício do plano" → "versão sugerida", só com exercícios que o app já mostra. */
export function versoesSugeridas(perfil: Perfil, progressao: Progressao | null): Record<string, string> {
  if (!progressao) return {}
  const permitidos = exerciciosPermitidos(perfil, EXERCICIOS)
  const mapa: Record<string, string> = {}
  for (const [familia, { exercicioId }] of Object.entries(progressao)) {
    if (!permitidos.some((e) => e.id === exercicioId)) continue
    for (const e of EXERCICIOS) if (e.progressao?.familia === familia && e.id !== exercicioId) mapa[e.id] = exercicioId
  }
  return mapa
}
