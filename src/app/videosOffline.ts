// Diz ao service worker quais vídeos guardar no aparelho: os do plano e os dos exercícios abertos.
import { porId } from '../exercicios'
import type { Plano } from '../treino/tipos'

export function videosParaGuardar(plano: Plano | null, abertos: string[]): string[] {
  const ids = new Set<string>(abertos)
  for (const d of plano?.dias ?? []) {
    for (const i of d.itens) ids.add(i.exercicioId)
    if (d.hiit) { ids.add(d.hiit.exercicioId); if (d.hiit.exercicioSemSalto) ids.add(d.hiit.exercicioSemSalto) }
  }
  return [...ids].flatMap((id) => {
    const m = porId(id)?.midia
    return m ? [`./${m.video}`] : []
  }).sort()
}

export function avisarVideos(urls: string[]) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
  void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ tipo: 'videos', urls }))
}
