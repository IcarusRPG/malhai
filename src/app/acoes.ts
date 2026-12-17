// Ações que mexem em mais de um dado salvo.
import { ler, registrarTreino, remover } from '../dados/armazenamento'
import { registroDe, sessaoTemAlgo } from '../treino/sessao'
import { navegar } from './rota'
import { avisar } from './som'

/** Encerra o treino em andamento: registra o que foi feito e vai para o resumo. */
export function finalizarSessao() {
  const s = ler('sessao')
  const plano = ler('plano')
  if (!s || !plano) return navegar('semana', true)
  const algo = sessaoTemAlgo(s)
  if (algo) {
    registrarTreino(registroDe(s, plano, Date.now()))
    avisar('conquista')
  }
  // Troca a tela antes de apagar a sessão, senão a execução redireciona para a semana.
  navegar(algo ? 'resumo' : 'semana', true)
  remover('sessao')
}
