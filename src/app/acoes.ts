// Ações que mexem em mais de um dado salvo.
import { ler, registrarTreino, remover } from '../dados/armazenamento'
import { registroDe } from '../treino/sessao'
import { navegar } from './rota'

/** Encerra o treino em andamento: registra o que foi feito e vai para o resumo. */
export function finalizarSessao() {
  const s = ler('sessao')
  const plano = ler('plano')
  if (!s || !plano) return navegar('semana', true)
  if (s.feitas.length) registrarTreino(registroDe(s, plano.dias[s.diaIndice]?.nome ?? 'Treino', Date.now()))
  // Troca a tela antes de apagar a sessão, senão a execução redireciona para a semana.
  navegar(s.feitas.length ? 'resumo' : 'semana', true)
  remover('sessao')
}
