"""Cria/atualiza src/exercicios/<id>.json a partir dos textos (sem animação: o exercício fica escondido até ter vídeo).
Nome, nível, equipamento, medida e um lado vêm sempre do catálogo. Uso: python aplicar_textos.py onda2_grupo1.json"""
import csv, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(AQUI, '..', '..')
EQ = {'barra': 'barra', 'anilha': 'anilha', 'halteres': 'halteres', 'banco': 'banco', 'kettlebell': 'kettlebell', 'elástico': 'elastico',
      'polia': 'polia', 'máquina': 'maquina', 'smith': 'smith', 'barra fixa': 'barra-fixa', 'paralelas': 'paralelas', 'esteira': 'esteira',
      'bicicleta': 'bicicleta', 'remo': 'remo', 'corda': 'corda'}
MED = {'repetições': 'repeticoes', 'tempo': 'segundos', 'distância': 'distancia'}
cat = {r['id']: r for r in csv.DictReader(open(os.path.join(APP, 'src', 'catalogo', 'catalogo.csv'), encoding='utf-8-sig'), delimiter=';')}
for t in json.load(open(os.path.join(AQUI, sys.argv[1]), encoding='utf8')):
    c = cat[t['id']]
    caminho = os.path.join(APP, 'src', 'exercicios', f"{t['id']}.json")
    antigo = json.load(open(caminho, encoding='utf8')) if os.path.exists(caminho) else {}
    d = {'id': t['id'], 'nome': c['nome'], 'modalidade': t['modalidade'], 'grupo': t['grupo'], 'nivel': c['nivel'], 'vista': t['vista'],
         'equipamento': [] if c['equipamento'] == 'nenhum' else [EQ[e.strip().lower()] for e in c['equipamento'].split(',')],
         'musculosPrincipais': t['musculosPrincipais'], 'musculosSecundarios': t['musculosSecundarios'],
         'medida': MED[c['medida']], 'passos': t['passos'], 'errosComuns': t['errosComuns'], 'dica': t['dica']}
    if c['um_lado'] == 'sim':
        d['unilateral'] = True
    if c['impacto'] == 'alto' or t.get('grupo') == 'cardio':
        d['impacto'] = c['impacto']
    d['alternativas'] = t['alternativas']
    d['animacao'] = antigo.get('animacao', {'poses': []})
    if 'midia' in antigo:
        d['midia'] = antigo['midia']
    d['revisado'] = False
    json.dump(d, open(caminho, 'w', encoding='utf8'), ensure_ascii=False, indent=2)
    open(caminho, 'a', encoding='utf8').write('\n')
    print('ok', t['id'], len(t['passos']), 'passos')
