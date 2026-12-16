"""Leva os vídeos aprovados para o app: copia MP4 e WebP para public/midia e preenche o campo `midia`
de src/exercicios/<id>.json. Uso: python publicar_midia.py <pasta_com_mp4_e_webp> <id> [<id> ...]"""
import json, os, shutil, sys

AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.normpath(os.path.join(AQUI, '..'))
NOMES = {'quadriceps': 'quadríceps', 'gluteos': 'glúteos', 'posterior-coxa': 'posterior de coxa', 'panturrilha': 'panturrilha',
         'core': 'abdômen', 'lombar': 'lombar', 'peitoral': 'peitoral', 'dorsais': 'dorsais', 'trapezio': 'trapézio',
         'ombros': 'ombros', 'biceps': 'bíceps', 'triceps': 'tríceps', 'antebraco': 'antebraço', 'adutores': 'adutores',
         'abdutores': 'abdutores', 'pescoco': 'pescoço'}


def lista(itens):
    itens = [NOMES[m] for m in itens]
    return itens[0] if len(itens) == 1 else ', '.join(itens[:-1]) + ' e ' + itens[-1]


def main():
    origem, ids = sys.argv[1], sys.argv[2:]
    destino = os.path.join(APP, 'public', 'midia')
    os.makedirs(destino, exist_ok=True)
    for id_ in ids:
        for ext in ('mp4', 'webp'):
            shutil.copyfile(os.path.join(origem, f'{id_}.{ext}'), os.path.join(destino, f'{id_}.{ext}'))
        caminho = os.path.join(APP, 'src', 'exercicios', f'{id_}.json')
        ex = json.load(open(caminho, encoding='utf8'))
        cfg = json.load(open(os.path.join(AQUI, 'exercicios', f'{id_}.json'), encoding='utf8'))
        alt = f"{ex['nome']}: animação 3D do movimento, com {lista(cfg['principais'])} em destaque."
        ex['midia'] = {
            'video': f'midia/{id_}.mp4',
            'imagem': f'midia/{id_}.webp',
            'alt': alt,
            'origem': 'Gerado no Blender pelos scripts de 3d/ (corpo MakeHuman via MPFB)',
            'licenca': 'Corpo base CC0; animação e vídeo do Malhaí',
            'corpo': cfg.get('corpo', 'masculino'),
        }
        json.dump(ex, open(caminho, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
        open(caminho, 'a', encoding='utf8').write('\n')
        print('ok', id_, alt)


if __name__ == '__main__':
    main()
