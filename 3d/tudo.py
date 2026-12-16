"""Um comando para gerar tudo: renderiza no Blender e cria o vídeo MP4 e a imagem WebP de cada exercício.

Uso (na pasta app/3d):
    python tudo.py                      # todos os exercícios de 3d/exercicios
    python tudo.py supino-reto afundo   # só estes
    python tudo.py --destino ../public/midia supino-reto

Precisa do Blender (com a extensão MPFB) e do FFmpeg. O caminho do Blender vem da variável BLENDER
ou do padrão abaixo. Retoma de onde parou: quadros já renderizados não são refeitos.
"""
import os, subprocess, sys

PASTA = os.path.dirname(os.path.abspath(__file__))
BLENDER = os.environ.get('BLENDER', os.path.expanduser(r'~\Ferramentas\blender\blender.exe'))


def main():
    args = sys.argv[1:]
    destino = os.path.join(PASTA, 'saida', 'midia')
    if '--destino' in args:
        i = args.index('--destino')
        destino = os.path.abspath(args[i + 1])
        del args[i:i + 2]
    ids = args or sorted(f[:-5] for f in os.listdir(os.path.join(PASTA, 'exercicios')) if f.endswith('.json'))
    quadros = os.path.join(PASTA, 'saida', 'quadros')
    subprocess.run([BLENDER, '-b', '--python', os.path.join(PASTA, 'gerar.py'), '--', quadros, *ids], check=True)
    subprocess.run([sys.executable, os.path.join(PASTA, 'finalizar.py'), quadros, destino, *ids], check=True)


if __name__ == '__main__':
    main()
