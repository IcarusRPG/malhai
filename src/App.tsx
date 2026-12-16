// Escolhe a tela pela rota.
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
import { TesteBoneco } from './telas/TesteBoneco'
import { Redirecionar } from './ui/componentes'

export default function App() {
  const [tela, param] = useRota()
  const temPlano = !!useDado('plano')
  const bloqueio = useDado('bloqueio')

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
    default: return <Redirecionar para="" />
  }
}
