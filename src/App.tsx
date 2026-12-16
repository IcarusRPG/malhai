// Escolhe a tela pela rota.
import { useEffect } from 'react'
import { migrarPlano } from './app/migracao'
import { useRota } from './app/rota'
import { useDado } from './app/useDado'
import { BoasVindas } from './telas/BoasVindas'
import { Biblioteca } from './telas/Biblioteca'
import { Bloqueio } from './telas/Bloqueio'
import { DetalheExercicio } from './telas/DetalheExercicio'
import { Execucao } from './telas/Execucao'
import { Formulario } from './telas/Formulario'
import { Hiit } from './telas/Hiit'
import { PerfilTela } from './telas/PerfilTela'
import { PlanoTela } from './telas/PlanoTela'
import { Resumo } from './telas/Resumo'
import { Semana } from './telas/Semana'
import { Revisao } from './telas/Revisao'
import { TesteBoneco } from './telas/TesteBoneco'
import { VERSAO_REGRAS } from './treino/config'
import { Redirecionar } from './ui/componentes'

export default function App() {
  const [tela, param] = useRota()
  const plano = useDado('plano')
  const temPlano = !!plano
  const bloqueio = useDado('bloqueio')
  // Plano de uma versão antiga das regras (por exemplo, salvo por outra aba): refaz antes de mostrar.
  const antigo = !!plano && plano.versao !== VERSAO_REGRAS
  useEffect(() => {
    if (antigo) migrarPlano()
  }, [antigo])
  if (antigo) return null

  switch (tela) {
    case undefined:
      if (temPlano) return <Redirecionar para="semana" />
      if (bloqueio) return <Redirecionar para="bloqueio" />
      return <BoasVindas />
    case 'formulario': return <Formulario etapa={Number(param) || 1} />
    case 'bloqueio': return <Bloqueio />
    case 'plano': return <PlanoTela />
    case 'semana': return <Semana />
    case 'execucao': return <Execucao />
    case 'hiit': return <Hiit key={param ?? 'livre'} doTreino={param === 'treino'} />
    case 'biblioteca': return param ? <DetalheExercicio key={param} id={param} /> : <Biblioteca />
    case 'resumo': return <Resumo />
    case 'perfil': return <PerfilTela />
    case 'boneco': return <TesteBoneco />
    case 'revisao': return <Revisao />
    default: return <Redirecionar para="" />
  }
}
