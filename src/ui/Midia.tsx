// Imagem e animação do exercício: vídeo 3D quando existe, senão o boneco desenhado.
// Só um vídeo toca por vez. Com movimento reduzido, aparece a imagem parada e o vídeo toca só se a pessoa pedir.
import { useEffect, useRef, useState } from 'react'
import { BonecoAnimado, BonecoParado, useMovimentoReduzido } from '../boneco/Boneco'
import type { Exercicio } from '../boneco/tipos'
import { IconePausa, IconePlay } from './Icones'

const url = (caminho: string) => `${import.meta.env.BASE_URL}${caminho}`

export function Miniatura({ exercicio, className = 'miniatura' }: { exercicio: Exercicio; className?: string }) {
  if (exercicio.midia) {
    return <img src={url(exercicio.midia.imagem)} alt="" className={`${className} miniatura-foto`} loading="lazy" decoding="async" width={640} height={640} />
  }
  return <BonecoParado exercicio={exercicio} fracao={0.6} rotulo="" className={className} />
}

// O vídeo que está tocando agora. Ao tocar outro, este pausa.
let tocandoAgora: HTMLVideoElement | null = null

export function AnimacaoExercicio({ exercicio, destacar }: { exercicio: Exercicio; destacar: boolean }) {
  if (!exercicio.midia) return <BonecoAnimado key={exercicio.id} exercicio={exercicio} destacar={destacar} />
  return <VideoExercicio key={exercicio.id} exercicio={exercicio} />
}

function VideoExercicio({ exercicio }: { exercicio: Exercicio }) {
  const midia = exercicio.midia!
  const reduzido = useMovimentoReduzido()
  const video = useRef<HTMLVideoElement>(null)
  const [pedido, setPedido] = useState(false)
  const [tocando, setTocando] = useState(false)
  const [velocidade, setVelocidade] = useState<0.5 | 1>(1)
  const mostrarVideo = !reduzido || pedido

  useEffect(() => {
    const v = video.current
    if (!v) return
    v.playbackRate = velocidade
  }, [velocidade, mostrarVideo])

  useEffect(() => {
    const v = video.current
    if (!v) return
    const aoTocar = () => {
      if (tocandoAgora && tocandoAgora !== v) tocandoAgora.pause()
      tocandoAgora = v
      setTocando(true)
    }
    const aoPausar = () => setTocando(false)
    v.addEventListener('play', aoTocar)
    v.addEventListener('pause', aoPausar)
    if (!v.paused) aoTocar()
    return () => {
      v.removeEventListener('play', aoTocar)
      v.removeEventListener('pause', aoPausar)
      if (tocandoAgora === v) tocandoAgora = null
    }
  }, [mostrarVideo])

  if (!mostrarVideo) {
    return (
      <div className="midia">
        <button type="button" className="midia-parada" onClick={() => setPedido(true)} aria-label={`Tocar vídeo: ${midia.alt}`}>
          <img src={url(midia.imagem)} alt={midia.alt} width={640} height={640} />
          <span className="midia-play" aria-hidden="true"><IconePlay /></span>
        </button>
        <p className="nota">Seu aparelho pede movimento reduzido. Toque na imagem para ver o vídeo.</p>
      </div>
    )
  }

  return (
    <div className="midia">
      <video
        ref={video}
        className="midia-video"
        src={url(midia.video)}
        poster={url(midia.imagem)}
        aria-label={midia.alt}
        muted
        loop
        playsInline
        autoPlay
        preload="auto"
        width={640}
        height={640}
      />
      <div className="controles">
        <button
          type="button"
          className="botao-icone"
          onClick={() => { const v = video.current; if (v) { if (v.paused) void v.play(); else v.pause() } }}
          aria-label={tocando ? 'Pausar' : 'Tocar'}
        >
          {tocando ? <IconePausa /> : <IconePlay />}
        </button>
        <div className="velocidade" role="group" aria-label="Velocidade">
          {([0.5, 1] as const).map((v) => (
            <button key={v} type="button" aria-pressed={velocidade === v} onClick={() => setVelocidade(v)}>
              {v === 0.5 ? '0,5x' : '1x'}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
