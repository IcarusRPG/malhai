"""Transforma os quadros renderizados em vídeo MP4 (sem som, em repetição, sobre a cor do cartão) e
imagem parada WebP. Uso: python finalizar.py <pasta_quadros> <pasta_destino> <id> [<id> ...]"""
import json, os, subprocess, sys
from PIL import Image

CARTAO = (0x19, 0x1B, 0x20)
META_KB = 250
PASTA = os.path.dirname(os.path.abspath(__file__))


def video(quadros, destino, nome):
    saida = os.path.join(destino, f'{nome}.mp4')
    for crf in range(26, 42, 2):
        subprocess.run([
            'ffmpeg', '-y', '-loglevel', 'error',
            '-f', 'lavfi', '-i', 'color=c=0x191B20:s=640x640:r=30',
            '-framerate', '30', '-i', os.path.join(quadros, 'q%03d.png'),
            '-filter_complex', '[0][1]overlay=shortest=1,format=yuv420p',
            '-c:v', 'libx264', '-preset', 'veryslow', '-crf', str(crf), '-tune', 'animation',
            '-movflags', '+faststart', '-an', saida,
        ], check=True)
        kb = os.path.getsize(saida) / 1024
        if kb <= META_KB:
            return saida, kb, crf
    return saida, kb, crf


def parada(quadros, destino, nome, fracao):
    arquivos = sorted(f for f in os.listdir(quadros) if f.startswith('q') and f.endswith('.png'))
    q = arquivos[min(len(arquivos) - 1, int(len(arquivos) * fracao))]
    fundo = Image.new('RGBA', (640, 640), CARTAO + (255,))
    fundo.alpha_composite(Image.open(os.path.join(quadros, q)).convert('RGBA'))
    saida = os.path.join(destino, f'{nome}.webp')
    fundo.convert('RGB').save(saida, 'WEBP', quality=78, method=6)
    return saida, os.path.getsize(saida) / 1024


def main():
    origem, destino, ids = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(destino, exist_ok=True)
    for id_ in ids:
        cfg = json.load(open(os.path.join(PASTA, 'exercicios', f'{id_}.json'), encoding='utf8'))
        q = os.path.join(origem, id_)
        v, kb, crf = video(q, destino, id_)
        p, kbp = parada(q, destino, id_, cfg.get('quadro_parado', 0.5))
        print(f'{id_}: video {kb:.0f} KB (crf {crf}), imagem {kbp:.0f} KB')


if __name__ == '__main__':
    main()
