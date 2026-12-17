// Conversões de dados salvos por versões antigas, feitas ao abrir o app, sem travar e sem perder histórico.
import { gravar, ler, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { DIAS_DA_SEMANA, VERSAO_REGRAS } from '../treino/config'
import { montarPlano, triar } from '../treino/regras'
import type { Perfil, Plano, Saude } from '../treino/tipos'
import { sincronizarAtivo } from './treinos'

/** Plano do Malhaí (os antigos, sem origem, também são). Só esses são refeitos quando as regras mudam. */
export const ehDoMalhai = (plano: Plano) => (plano.origem ?? 'malhai') === 'malhai'

/** O plano salvo precisa ser refeito pelas regras novas? */
export const planoDesatualizado = (plano: Plano | null) => !!plano && ehDoMalhai(plano) && plano.versao !== VERSAO_REGRAS

/**
 * Dá um id fixo a cada dia de um plano antigo. O id segue o dia da semana (m0 = segunda),
 * igual aos planos novos do Malhaí, para o histórico continuar apontando para o mesmo dia.
 */
export function comIdsNosDias(plano: Plano): Plano {
  if (plano.dias.every((d) => d.id)) return plano
  const semana = DIAS_DA_SEMANA[plano.dias.length] ?? []
  const usados = new Set<string>()
  const dias = plano.dias.map((d, i) => {
    let id = d.id || `m${d.diaSemana ?? semana[i] ?? i}`
    while (usados.has(id)) id = `${id}x`
    usados.add(id)
    return { ...d, id }
  })
  return { ...plano, dias }
}

/**
 * Registros e sessão antigos só tinham a posição do dia (diaIndice). Ganham o id do dia,
 * pelo plano que existia quando foram feitos. A posição fica guardada também.
 * Devolve true se algo foi convertido.
 */
export function migrarDias(): boolean {
  let mudou = false
  const salvo = ler('plano')
  if (!salvo) return false
  const plano = comIdsNosDias(salvo)
  if (plano !== salvo) { gravar('plano', plano); mudou = true }
  const idDe = (i: number | undefined) => (i === undefined ? undefined : plano.dias[i]?.id)

  const historico = ler('historico') ?? []
  if (historico.some((r) => !r.diaId && idDe(r.diaIndice))) {
    gravar('historico', historico.map((r) => (r.diaId ? r : { ...r, diaId: idDe(r.diaIndice) })))
    mudou = true
  }
  const sessao = ler('sessao')
  if (sessao && !sessao.diaId) {
    const id = idDe(sessao.diaIndice)
    if (id) gravar('sessao', { ...sessao, diaId: id })
    else remover('sessao')
    mudou = true
  }
  return mudou
}

/** Devolve true se o plano foi refeito. Planos montados pela pessoa ou pelo personal nunca são refeitos. */
export function migrarPlano(hoje = new Date()): boolean {
  migrarDias()
  const plano = ler('plano')
  if (!plano || !planoDesatualizado(plano)) return false
  const perfil = ler('perfil')
  // Um treino em andamento foi montado com as regras antigas: é descartado.
  remover('sessao')
  try {
    if (!perfil) throw new Error('sem perfil')
    perfil.equipamentos ??= []
    gravar('plano', montarPlano(perfil, CATALOGO_REGRAS, hoje, { favoritos: ler('favoritos') ?? [] }))
    sincronizarAtivo()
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
