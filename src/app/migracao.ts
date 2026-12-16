// Quando as regras de treino mudam, o plano salvo é refeito com o mesmo perfil, sem travar o app.
import { gravar, ler, remover } from '../dados/armazenamento'
import { EXERCICIOS } from '../exercicios'
import { VERSAO_REGRAS } from '../treino/config'
import { montarPlano } from '../treino/regras'

/** Devolve true se o plano foi refeito. */
export function migrarPlano(hoje = new Date()): boolean {
  const plano = ler('plano')
  if (!plano || plano.versao === VERSAO_REGRAS) return false
  const perfil = ler('perfil')
  // Um treino em andamento foi montado com as regras antigas: é descartado.
  remover('sessao')
  try {
    if (!perfil) throw new Error('sem perfil')
    perfil.equipamentos ??= []
    gravar('plano', montarPlano(perfil, EXERCICIOS, hoje))
    gravar('avisoNovoPlano', true)
  } catch {
    // Sem perfil válido não dá para refazer: volta para o começo, com o histórico preservado.
    remover('plano')
  }
  return true
}
