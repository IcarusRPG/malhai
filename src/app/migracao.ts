// Quando as regras de treino mudam, o plano salvo é refeito com o mesmo perfil, sem travar o app.
import { gravar, ler, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { VERSAO_REGRAS } from '../treino/config'
import { montarPlano, triar } from '../treino/regras'
import type { Perfil, Saude } from '../treino/tipos'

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
    gravar('plano', montarPlano(perfil, CATALOGO_REGRAS, hoje))
    gravar('avisoNovoPlano', true)
  } catch {
    // Sem perfil válido não dá para refazer: volta para o começo, com o histórico preservado.
    remover('plano')
  }
  return true
}

/**
 * Perfis antigos guardavam cada resposta de saúde. Agora fica só o resultado, a data e a versão das perguntas.
 * Devolve true se algo foi convertido.
 */
export function migrarTriagem(hoje = new Date()): boolean {
  let mudou = false
  const perfil = ler('perfil') as (Perfil & { saude?: Saude }) | null
  if (perfil?.saude) {
    const { saude, ...resto } = perfil
    gravar('perfil', { ...resto, triagem: resto.triagem ?? triar(saude, hoje) })
    mudou = true
  }
  const rascunho = ler('rascunho') as (Partial<Perfil> & { etapa?: number; saude?: Saude }) | null
  if (rascunho?.saude) {
    delete rascunho.saude
    gravar('rascunho', rascunho)
    mudou = true
  }
  return mudou
}
