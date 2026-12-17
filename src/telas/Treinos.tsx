// Meus treinos: até 5 salvos, um em uso. Trocar, editar, apagar ou montar outro.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { apagarTreino, ativarTreino, cabeMaisUm, podeEditar, TEXTO_PERSONAL, treinosSalvos } from '../app/treinos'
import { useDado } from '../app/useDado'
import { MONTADOR } from '../treino/config'
import { errosDoPlano } from '../treino/montador'
import { infoTipo } from '../treino/tiposTreino'
import type { Plano } from '../treino/tipos'
import { Botao, Confirmar, Pagina, Redirecionar } from '../ui/componentes'

const ORIGEM = { malhai: 'Montado pelo Malhaí', proprio: 'Montado por você', personal: 'Montado pelo seu personal' }

const nomeDoTreino = (t: Plano) => t.nomeTreino ?? (t.tipo ? `Malhaí: ${infoTipo(t.tipo).nome.toLowerCase()}` : 'Treino do Malhaí')

export function Treinos() {
  const perfil = useDado('perfil')
  const ativo = useDado('plano')
  useDado('treinos')
  const [apagar, setApagar] = useState<Plano | null>(null)
  if (!perfil) return <Redirecionar para="" />
  const lista = treinosSalvos()
  return (
    <Pagina titulo="Meus treinos" voltar={ativo ? 'semana' : 'escolha'} nav={ativo ? 'perfil' : undefined}>
      <p className="texto-2">Você pode guardar até {MONTADOR.maxTreinosSalvos} treinos. Um fica em uso na semana.</p>
      {lista.length === 0 && <p className="texto-2">Nenhum treino salvo ainda.</p>}
      {lista.map((t) => {
        const emUso = ativo?.id === t.id
        const erros = errosDoPlano(t)
        const forca = t.dias.filter((d) => d.tipo === 'forca').length
        return (
          <section key={t.id} className={`cartao pilha${emUso ? ' treino-em-uso' : ''}`}>
            <div className="linha-titulo">
              <h2>{nomeDoTreino(t)}</h2>
              {emUso && <span className="selo-feito">Em uso</span>}
            </div>
            <p className="texto-2">
              {ORIGEM[t.origem ?? 'malhai']}. {forca} {forca === 1 ? 'dia' : 'dias'} de força{t.dias.length > forca ? ` e ${t.dias.length - forca} de cardio` : ''}.
            </p>
            {t.origem === 'personal' && <p className="texto-2">{TEXTO_PERSONAL}</p>}
            {erros.length > 0 && <p className="texto-2 pequeno">Ainda incompleto: {erros[0]}</p>}
            <div className="linha-botoes">
              {!emUso && <Botao variante="secundario" disabled={erros.length > 0} onClick={() => { ativarTreino(t.id!); navegar('semana') }}>Usar</Botao>}
              {podeEditar(t) && <Botao variante="secundario" onClick={() => navegar(`montar/${t.id}`)}>Editar</Botao>}
              {!emUso && <Botao variante="secundario" onClick={() => setApagar(t)}>Apagar</Botao>}
            </div>
            {podeEditar(t) && (t.origem ?? 'malhai') === 'malhai' && (
              <p className="texto-2 pequeno">Se você editar, ele vira um treino seu e o Malhaí não muda mais sozinho.</p>
            )}
          </section>
        )
      })}
      {cabeMaisUm() && ativo?.origem !== 'personal' && <Botao onClick={() => navegar('montar')}>Montar um novo treino</Botao>}
      {ativo?.origem !== 'personal' && <Botao variante="secundario" onClick={() => navegar('tipos')}>Ver os tipos de treino do Malhaí</Botao>}
      <Confirmar aberta={!!apagar} titulo="Apagar este treino?" confirmar="Apagar" perigo
        texto={`O treino "${apagar ? nomeDoTreino(apagar) : ''}" sai da lista. O histórico do que você já fez continua salvo.`}
        aoConfirmar={() => { if (apagar?.id) apagarTreino(apagar.id); setApagar(null) }} aoFechar={() => setApagar(null)} />
    </Pagina>
  )
}
