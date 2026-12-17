// Perfil: editar respostas, refazer o treino, preferências e apagar os dados.
import { useEffect, useState } from 'react'
import { navegar } from '../app/rota'
import { useDado } from '../app/useDado'
import { apagarTudo, gravar, ler, PREFERENCIAS_PADRAO, remover } from '../dados/armazenamento'
import { sincronizarAtivo, TEXTO_PERSONAL } from '../app/treinos'
import { NOME_SOM, ouvirSom, vibracaoSuportada, vozPortugues } from '../app/som'
import type { Preferencias, SomFim, Volume } from '../treino/tipos'
import { CATALOGO_REGRAS } from '../exercicios'
import { idadeEm, montarPlano, TEXTO_NIVEL, TEXTO_OBJETIVO } from '../treino/regras'
import { Alternar, Botao, Confirmar, Opcoes, Pagina, Redirecionar } from '../ui/componentes'
import { IconeSom } from '../ui/Icones'

const LOCAL = { academia: 'Academia', casa: 'Casa', 'ar-livre': 'Ar livre' }

export function PerfilTela() {
  const perfil = useDado('perfil')
  const plano = useDado('plano')
  const [confirmar, setConfirmar] = useState<'refazer' | 'apagar' | null>(null)
  if (!perfil) return <Redirecionar para="" />

  const editar = () => {
    gravar('rascunho', { ...perfil, etapa: 1 })
    navegar('formulario/1')
  }
  const doMalhai = !plano || (plano.origem ?? 'malhai') === 'malhai'
  const refazer = () => {
    remover('sessao')
    gravar('plano', montarPlano(perfil, CATALOGO_REGRAS, new Date(), { favoritos: ler('favoritos') ?? [] }))
    sincronizarAtivo()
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
      <section className="cartao pilha">
        <h2>Treino</h2>
        {plano?.origem === 'personal' ? (
          <p className="texto-2">{TEXTO_PERSONAL}</p>
        ) : (
          <>
            <Botao onClick={() => navegar('escolha')}>Mudar meu treino</Botao>
            {doMalhai && (
              <>
                <p className="texto-2">Monta o treino de novo com as respostas atuais. O histórico continua salvo.</p>
                <Botao variante="secundario" onClick={() => setConfirmar('refazer')}>Refazer o treino</Botao>
              </>
            )}
          </>
        )}
        <Botao variante="secundario" onClick={() => navegar('treinos')}>Meus treinos salvos</Botao>
      </section>
      <SonsDoTreino />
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

/** Sons do treino: qual som marca o fim, volume, contagem, voz e vibração. */
function SonsDoTreino() {
  const salvo = useDado('preferencias') ?? PREFERENCIAS_PADRAO
  const prefs: Required<Preferencias> = { somFim: 'sino', volume: 'alto', contagem: true, voz: false, ...salvo }
  const mudar = (p: Partial<Preferencias>) => gravar('preferencias', { ...salvo, ...p })
  // As vozes do aparelho chegam depois de a página abrir.
  const [temVoz, setTemVoz] = useState(() => !!vozPortugues())
  useEffect(() => {
    if (typeof speechSynthesis === 'undefined') return
    const ver = () => setTemVoz(!!vozPortugues())
    speechSynthesis.addEventListener('voiceschanged', ver)
    return () => speechSynthesis.removeEventListener('voiceschanged', ver)
  }, [])
  return (
    <section className="cartao pilha">
      <h2>Sons do treino</h2>
      <Alternar rotulo="Aviso sonoro" ligado={prefs.som} aoMudar={(v) => mudar({ som: v })} />
      {prefs.som && (
        <>
          <fieldset className="sons-fim">
            <legend className="campo-rotulo">Som de fim</legend>
            {(Object.keys(NOME_SOM) as SomFim[]).map((s) => (
              <div key={s} className="linha-som">
                <label className="opcao-som">
                  <input type="radio" name="som-fim" checked={prefs.somFim === s} onChange={() => mudar({ somFim: s })} />
                  <span>{NOME_SOM[s]}{s === 'sino' ? ' (padrão)' : ''}</span>
                </label>
                <Botao variante="secundario" className="botao-ouvir" onClick={() => ouvirSom(s, prefs.volume)} aria-label={`Ouvir ${NOME_SOM[s]}`}>
                  <IconeSom /> Ouvir
                </Botao>
              </div>
            ))}
          </fieldset>
          <Opcoes<Volume> legenda="Volume" colunas={3} valor={prefs.volume}
            opcoes={[{ valor: 'baixo', rotulo: 'Baixo' }, { valor: 'medio', rotulo: 'Médio' }, { valor: 'alto', rotulo: 'Alto' }]}
            aoMudar={(v) => mudar({ volume: v as Volume })} />
          <Alternar rotulo="Contagem 3, 2, 1" ligado={prefs.contagem} aoMudar={(v) => mudar({ contagem: v })} />
          {temVoz && <Alternar rotulo="Voz no fim do descanso" ligado={prefs.voz} aoMudar={(v) => mudar({ voz: v })} />}
        </>
      )}
      {vibracaoSuportada() && <Alternar rotulo="Vibração" ligado={prefs.vibracao} aoMudar={(v) => mudar({ vibracao: v })} />}
      <p className="texto-2 pequeno">Se não ouvir nada, aumente o volume e confira se o aparelho está no silencioso.</p>
    </section>
  )
}
