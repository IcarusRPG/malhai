// Escolhe a tela pela rota.
import { useEffect, useMemo } from 'react'
import { avisarVideos, videosParaGuardar } from './app/videosOffline'
import { migrarPlano, planoDesatualizado } from './app/migracao'
import { useRota } from './app/rota'
import { useDado } from './app/useDado'
import { Atividade } from './telas/Atividade'
import { BoasVindas } from './telas/BoasVindas'
import { Biblioteca } from './telas/Biblioteca'
import { Bloqueio } from './telas/Bloqueio'
import { DetalheExercicio } from './telas/DetalheExercicio'
import { Execucao } from './telas/Execucao'
import { DetalheTipo, Escolha, Tipos } from './telas/Escolha'
import { Montador, MontadorInicio } from './telas/Montador'
import { Treinos } from './telas/Treinos'
import { Formulario } from './telas/Formulario'
import { Hiit } from './telas/Hiit'
import { PerfilTela } from './telas/PerfilTela'
import { PlanoTela } from './telas/PlanoTela'
import { Resumo } from './telas/Resumo'
import { Semana } from './telas/Semana'
import { Revisao } from './telas/Revisao'
import { Progresso } from './telas/Progresso'
import { TesteBoneco } from './telas/TesteBoneco'
import { Redirecionar } from './ui/componentes'

export default function App() {
  const [tela, param] = useRota()
  const plano = useDado('plano')
  const temPlano = !!plano
  const bloqueio = useDado('bloqueio')
  const temPerfil = !!useDado('perfil')
  // Plano de uma versão antiga das regras (por exemplo, salvo por outra aba): refaz antes de mostrar.
  const antigo = planoDesatualizado(plano)
  useEffect(() => {
    if (antigo) migrarPlano()
  }, [antigo])
  // Vídeos guardados offline: só os do treino e os dos exercícios abertos.
  const abertos = useDado('abertos')
  const videos = useMemo(() => videosParaGuardar(plano, abertos ?? []).join('|'), [plano, abertos])
  useEffect(() => {
    if (import.meta.env.PROD) avisarVideos(videos ? videos.split('|') : [])
  }, [videos])
  if (antigo) return null

  switch (tela) {
    case undefined:
      if (temPlano) return <Redirecionar para="semana" />
      if (bloqueio) return <Redirecionar para="bloqueio" />
      // Respondeu o formulário mas ainda não escolheu como montar o treino.
      if (temPerfil) return <Redirecionar para="escolha" />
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
    case 'atividade': return <Atividade />
    case 'progresso': return <Progresso />
    case 'escolha': return <Escolha />
    case 'tipos': return param ? <DetalheTipo key={param} id={param} /> : <Tipos />
    case 'montar': return param ? <Montador id={param} /> : <MontadorInicio />
    case 'treinos': return <Treinos />
    default: return <Redirecionar para="" />
  }
}
