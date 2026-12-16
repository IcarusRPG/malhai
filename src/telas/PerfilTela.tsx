// Perfil: editar respostas, refazer o treino, preferências e apagar os dados.
import { useState } from 'react'
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { apagarTudo, gravar, PREFERENCIAS_PADRAO, remover } from '../dados/armazenamento'
import { CATALOGO_REGRAS } from '../exercicios'
import { idadeEm, montarPlano, TEXTO_NIVEL, TEXTO_OBJETIVO } from '../treino/regras'
import { Alternar, Botao, Confirmar, Pagina, Redirecionar } from '../ui/componentes'

const LOCAL = { academia: 'Academia', casa: 'Casa', 'ar-livre': 'Ar livre' }

export function PerfilTela() {
  const perfil = useDado('perfil')
  const prefs = useDado('preferencias') ?? PREFERENCIAS_PADRAO
  const [confirmar, setConfirmar] = useState<'refazer' | 'apagar' | null>(null)
  if (!perfil) return <Redirecionar para="" />

  const editar = () => {
    gravar('rascunho', { ...perfil, etapa: 1 })
    navegar('formulario/1')
  }
  const refazer = () => {
    remover('sessao')
    gravar('plano', montarPlano(perfil, CATALOGO_REGRAS))
    setConfirmar(null)
    navegar('plano')
  }

  return (
    <Pagina titulo="Perfil" nav="perfil" rodape>
      <section className="cartao">
        <h2>{perfil.nome}</h2>
        <dl className="legenda">
          <div><dt>Idade</dt><dd>{idadeEm(perfil.nascimento, new Date())} anos</dd></div>
          <div><dt>Objetivo</dt><dd>{TEXTO_OBJETIVO[perfil.objetivo].replace(/^./, (c) => c.toUpperCase())}</dd></div>
          <div><dt>Experiência</dt><dd>{TEXTO_NIVEL[perfil.nivel].replace(/^./, (c) => c.toUpperCase())}</dd></div>
          <div><dt>Local</dt><dd>{LOCAL[perfil.local]}</dd></div>
          <div><dt>Rotina</dt><dd>{perfil.diasPorSemana} dias, {perfil.minutosPorTreino} min</dd></div>
        </dl>
        <Botao variante="secundario" onClick={editar}>Editar respostas</Botao>
      </section>
      <section className="cartao">
        <h2>Treino</h2>
        <p className="texto-2">Monta o treino de novo com as respostas atuais. O histórico continua salvo.</p>
        <Botao variante="secundario" onClick={() => setConfirmar('refazer')}>Refazer o treino</Botao>
      </section>
      <section className="cartao">
        <h2>Avisos do cronômetro</h2>
        <Alternar rotulo="Aviso sonoro" ligado={prefs.som} aoMudar={(v) => gravar('preferencias', { ...prefs, som: v })} />
        <Alternar rotulo="Vibração" ligado={prefs.vibracao} aoMudar={(v) => gravar('preferencias', { ...prefs, vibracao: v })} />
      </section>
      <section className="cartao">
        <h2>Seus dados</h2>
        <p className="texto-2">Tudo fica salvo só neste aparelho.</p>
        <Botao variante="perigo" onClick={() => setConfirmar('apagar')}>Apagar todos os dados</Botao>
      </section>
      <p className="centro"><a className="link" href="#/boneco">Página de teste do boneco</a></p>

      <Confirmar aberta={confirmar === 'refazer'} titulo="Refazer o treino?" confirmar="Refazer"
        texto="O plano atual será trocado por um novo. Um treino em andamento será descartado."
        aoConfirmar={refazer} aoFechar={() => setConfirmar(null)} />
      <Confirmar aberta={confirmar === 'apagar'} titulo="Apagar todos os dados?" confirmar="Apagar tudo" perigo
        texto="Suas respostas, o plano e o histórico de treinos serão apagados deste aparelho. Não dá para desfazer."
        aoConfirmar={() => { apagarTudo(); setConfirmar(null); navegar('') }} aoFechar={() => setConfirmar(null)} />
    </Pagina>
  )
}
