# Gera os vídeos 3D dos exercícios a partir de exercicios/<id>.json.
# Uso: blender -b --python gerar.py -- <saida> <id> [<id> ...] [--previa]
# Cada quadro é calculado aqui (poses, equipamento e mãos na pegada) e gravado como chave.
import bpy, sys, os, math, json, shutil
from mathutils import Vector, Matrix, Quaternion, Euler

PASTA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, PASTA)
import humano
import movimento
from humano import srgb, material_simples

FPS = 30


# ---------- Pegada: onde a barra fica dentro da mão fechada ----------

def medir_pegada(h, rig, lado):
    """Matriz da pegada no espaço do osso da mão: origem no centro do cabo, X ao longo do cabo
    (do indicador para o mindinho), Z apontando para o punho."""
    humano.fechar_maos(rig, 1.0, (lado,))
    # Só a armadura deforma aqui: sem máscara nem suavização, os índices batem com a malha.
    estados = [(m, m.show_viewport) for m in h.modifiers if m.type != 'ARMATURE']
    for m, _ in estados:
        m.show_viewport = False
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = h.evaluated_get(dg)
    me = ev.to_mesh()
    for m, v in estados:
        m.show_viewport = v
    nomes = {g.index: g.name for g in h.vertex_groups}
    pos = {v.index: h.matrix_world @ v.co for v in me.vertices}

    def centro(grupos, minimo=0.5):
        pts = []
        for v in h.data.vertices:
            w = sum(g.weight for g in v.groups if nomes[g.group] in grupos)
            if w >= minimo:
                pts.append(pos[v.index])
        return sum(pts, Vector()) / len(pts)

    dedos = centro({f'{d}_02_{lado}' for d in ('index', 'middle', 'ring', 'pinky')})
    palma = centro({f'hand_{lado}'}, 0.8)
    ev.to_mesh_clear()
    pb = rig.pose.bones[f'hand_{lado}']
    M = rig.matrix_world @ pb.matrix
    ind = rig.matrix_world @ rig.pose.bones[f'index_01_{lado}'].head
    mind = rig.matrix_world @ rig.pose.bones[f'pinky_01_{lado}'].head
    c = (dedos + palma) / 2
    x = (mind - ind).normalized()
    z = (M.translation - c)
    z = (z - x * z.dot(x)).normalized()
    y = z.cross(x)
    G = Matrix.Identity(4)
    G.col[0][:3], G.col[1][:3], G.col[2][:3] = x, y, z
    G.translation = c
    humano.fechar_maos(rig, 0.0, (lado,))
    return M.inverted() @ G  # pegada em relação à mão


# ---------- Cena ----------

def limpar():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)


def cena_ilustrada(cfg):
    """Eevee com luz de um sol: o material ilustrado transforma a luz em faixas chapadas."""
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 16
    sc.render.resolution_x = sc.render.resolution_y = 640
    sc.render.film_transparent = True
    sc.render.fps = FPS
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('mundo')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.0
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    c = cfg['camera']
    cam.data.lens = c.get('lente', 50)
    cam.location = c['pos']
    olhar(cam, Vector(c['alvo']))
    # Sol vindo de cima, do lado da câmera: a frente do corpo fica clara e o lado de longe, na sombra.
    sol = bpy.data.objects.new('sol', bpy.data.lights.new('sol', 'SUN'))
    sol.data.energy = 1.0
    sol.data.angle = math.radians(8)
    sc.collection.objects.link(sol)
    v = (Vector(c['pos']) - Vector(c['alvo'])).normalized()
    lado = Vector((v.y, -v.x, 0)).normalized()
    direcao = (v * 0.55 + lado * 0.6 + Vector((0, 0, 1.1))).normalized()
    sol.rotation_euler = (-direcao).to_track_quat('-Z', 'Y').to_euler()
    # Sombra de contato: mancha suave no chão, embaixo da pessoa.
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, cfg.get('sombra_y', 0.0), 0.002))
    chao = bpy.context.active_object
    chao.name = 'chao'
    chao.scale = cfg.get('sombra', (1.1, 0.8, 1))
    m = bpy.data.materials.new('sombra')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    gr = nt.nodes.new('ShaderNodeTexGradient')
    gr.gradient_type = 'SPHERICAL'
    mp = nt.nodes.new('ShaderNodeMapping')
    mp.inputs['Location'].default_value = (0.5, 0.5, 0)
    mp.inputs['Scale'].default_value = (2, 2, 1)
    ve = nt.nodes.new('ShaderNodeVectorMath')
    ve.operation = 'SUBTRACT'
    ve.inputs[1].default_value = (0.5, 0.5, 0)
    nt.links.new(tc.outputs['UV'], ve.inputs[0])
    nt.links.new(ve.outputs[0], mp.inputs['Vector'])
    mp.inputs['Location'].default_value = (0, 0, 0)
    nt.links.new(mp.outputs['Vector'], gr.inputs['Vector'])
    rampa = nt.nodes.new('ShaderNodeMapRange')
    rampa.inputs['To Min'].default_value = 0.0
    rampa.inputs['To Max'].default_value = 0.55
    nt.links.new(gr.outputs['Fac'], rampa.inputs['Value'])
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = (0, 0, 0, 1)
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(rampa.outputs['Result'], mx.inputs['Fac'])
    nt.links.new(tr.outputs['BSDF'], mx.inputs[1])
    nt.links.new(em.outputs['Emission'], mx.inputs[2])
    nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])
    m.surface_render_method = 'BLENDED'
    chao.data.materials.append(m)
    return cam


def cena(cfg):
    if humano.ESTILO['nome'] == 'ilustrado':
        return cena_ilustrada(cfg)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = cfg.get('amostras', 16)
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04
    sc.render.use_persistent_data = True  # não refaz a cena a cada quadro
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 0
    sc.cycles.transparent_max_bounces = 2
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.render.resolution_x = sc.render.resolution_y = 640
    sc.render.film_transparent = True
    sc.render.fps = FPS
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    w = bpy.data.worlds.new('mundo')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.22
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    c = cfg['camera']
    cam.data.lens = c.get('lente', 50)
    cam.location = c['pos']
    olhar(cam, Vector(c['alvo']))
    # Luz principal do lado e de cima, recorte por trás e um preenchimento fraco.
    ang = math.atan2(c['pos'][0] - c['alvo'][0], -(c['pos'][1] - c['alvo'][1]))
    for nome, da, alt, dist, e, tam in (('principal', -55, 3.2, 3.2, 420, 1.6), ('recorte', 160, 2.6, 3.0, 260, 1.2),
                                         ('preenchimento', 50, 1.2, 3.5, 60, 3.0)):
        a = ang + math.radians(da)
        l = bpy.data.lights.new(nome, 'AREA')
        l.energy, l.size = e, tam
        o = bpy.data.objects.new(nome, l)
        sc.collection.objects.link(o)
        alvo = Vector(c['alvo'])
        o.location = (alvo.x + dist * math.sin(a), alvo.y - dist * math.cos(a), alt)
        olhar(o, alvo)
    # Chão que só recebe sombra.
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
    chao = bpy.context.active_object
    chao.name = 'chao'
    chao.is_shadow_catcher = True
    return cam


def olhar(obj, alvo):
    d = alvo - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


# ---------- Equipamentos ----------

def cilindro(nome, raio, comp, mat, eixo='X', pai=None, pos=(0, 0, 0), verts=32):
    bpy.ops.mesh.primitive_cylinder_add(radius=raio, depth=comp, vertices=verts, location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = nome
    if eixo == 'X':
        o.rotation_euler = (0, math.radians(90), 0)
    elif eixo == 'Y':
        o.rotation_euler = (math.radians(90), 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    o.location = pos
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    if pai:
        o.parent = pai
    return o


def caixa(nome, tam, pos, mat, pai=None, chanfro=0.01):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.active_object
    o.name = nome
    o.scale = tam
    bpy.ops.object.transform_apply(scale=True)
    if chanfro:
        m = o.modifiers.new('chanfro', 'BEVEL')
        m.width, m.segments = chanfro, 3
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    if pai:
        o.parent = pai
    return o


def barra(eq):
    """Barra com anilhas. O objeto 'barra' é o centro; o eixo é X."""
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    anilha = material_simples('anilha', '#2C2F36', 0.55)
    borda = material_simples('borda', '#3A3E46', 0.4)
    centro = bpy.data.objects.new('barra', None)
    bpy.context.scene.collection.objects.link(centro)
    comp = eq.get('comprimento', 2.0)
    cilindro('barra_haste', 0.0135, comp * 0.66, aco, pai=centro)
    r_anilha = eq.get('raio_anilha', 0.19)
    if r_anilha <= 0:
        # Barra da polia alta: sem anilhas, com as pontas emborrachadas.
        escuro = material_simples('anilha', '#2C2F36', 0.55)
        for s in (1, -1):
            cilindro('pegador', 0.017, comp * 0.18, escuro, pai=centro, pos=(s * comp * 0.38, 0, 0))
        return centro
    for s in (1, -1):
        cilindro('luva', 0.025, comp * 0.17, aco, pai=centro, pos=(s * comp * 0.415, 0, 0))
        cilindro('colar', 0.036, 0.02, aco, pai=centro, pos=(s * comp * 0.335, 0, 0))
        x = s * (comp * 0.335 + 0.035)
        cilindro('anilha', r_anilha, 0.045, anilha, pai=centro, pos=(x, 0, 0), verts=48)
        cilindro('anilha_aro', r_anilha + 0.004, 0.02, borda, pai=centro, pos=(x, 0, 0), verts=48)
    return centro


def manopla(eq):
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    escuro = material_simples('anilha', '#2C2F36', 0.55)
    centro = bpy.data.objects.new('barra', None)
    bpy.context.scene.collection.objects.link(centro)
    cilindro('manopla_cabo', 0.016, 0.13, escuro, pai=centro)
    for s in (1, -1):
        cilindro('manopla_lado', 0.006, 0.09, aco, eixo='Z', pai=centro, pos=(s * 0.072, 0, 0.035))
    cilindro('argola', 0.007, 0.05, aco, eixo='Z', pai=centro, pos=(0, 0, -0.045))
    return centro


def corda(eq):
    """Corda de tríceps: duas pontas que saem da argola, com bolas nas pontas. Eixo Z sai do cabo."""
    escuro = material_simples('anilha', '#2C2F36', 0.55)
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    centro = bpy.data.objects.new('barra', None)
    bpy.context.scene.collection.objects.link(centro)
    cilindro('argola', 0.012, 0.05, aco, eixo='Z', pai=centro, pos=(0, 0, -0.05))
    for s_ in (1, -1):
        ponta = cilindro('corda', 0.013, 0.26, escuro, eixo='Z', pai=centro, pos=(s_ * 0.045, 0, 0.1))
        ponta.rotation_euler = (0, math.radians(s_ * 20), 0)
        cilindro('corda_bola', 0.022, 0.04, escuro, eixo='Z', pai=centro, pos=(s_ * 0.09, 0, 0.225))
    return centro


def triangulo(eq):
    """Triângulo da remada: dois pegadores paralelos, perto um do outro, em pé (eixo Y)."""
    escuro = material_simples('anilha', '#2C2F36', 0.55)
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    centro = bpy.data.objects.new('barra', None)
    bpy.context.scene.collection.objects.link(centro)
    cilindro('argola', 0.008, 0.05, aco, eixo='Z', pai=centro, pos=(0, 0, -0.05))
    for s_ in (1, -1):
        cilindro('tri_lado', 0.009, 0.17, aco, eixo='Z', pai=centro, pos=(s_ * 0.03, 0, 0.05)).rotation_euler = (0, math.radians(s_ * 22), 0)
        cilindro('tri_pega', 0.016, 0.12, escuro, eixo='Y', pai=centro, pos=(s_ * 0.06, 0, 0.13))
    return centro


def halteres(eq):
    """Um halter para cada mão: objetos 'halter_l' e 'halter_r', com o cabo no eixo X."""
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    escuro = material_simples('anilha', '#2C2F36', 0.55)
    peso = eq.get('peso', 1.0)  # 1 = cabeça média; maior = cabeças maiores
    r = 0.05 * peso ** 0.5
    objs = {}
    for lado in eq.get('lados', ('l', 'r')):
        centro = bpy.data.objects.new(f'halter_{lado}', None)
        bpy.context.scene.collection.objects.link(centro)
        cilindro('halter_cabo', 0.016, 0.15, aco, pai=centro)
        for s_ in (1, -1):
            cilindro('halter_cabeca', r, 0.075, escuro, pai=centro, pos=(s_ * 0.112, 0, 0), verts=8)
        objs[f'halter_{lado}'] = centro
    return objs


def esteira(eq):
    """Esteira parada: base, lona, laterais e painel na frente (lado -Y da pessoa)."""
    lona = material_simples('lona', '#1B1D22', 0.85)
    corpo = material_simples('metal', '#4A4E57', 0.45, 0.6)
    x, y = eq.get('pos', (0, 0))
    caixa('esteira_base', (0.78, 1.75, 0.16), (x, y, 0.08), corpo, chanfro=0.03)
    caixa('esteira_lona', (0.52, 1.6, 0.012), (x, y, 0.166), lona, chanfro=0.004)
    for s_ in (1, -1):
        caixa('esteira_coluna', (0.05, 0.07, 1.0), (x + s_ * 0.34, y - 0.78, 0.6), corpo, chanfro=0.01)
        caixa('esteira_apoio', (0.04, 0.45, 0.04), (x + s_ * 0.34, y - 0.55, 1.08), corpo, chanfro=0.01)
    caixa('esteira_painel', (0.72, 0.12, 0.26), (x, y - 0.82, 1.18), corpo, chanfro=0.03)
    return {'altura_lona': 0.172}


def parede(eq):
    """Parede lisa: face voltada para +Y, em y = pos."""
    reboco = material_simples('parede', '#2A2D33', 0.9)
    y = eq.get('pos', -1.0)
    # face = 1: a parede olha para +Y (fica na frente da pessoa); -1: olha para -Y (fica atrás).
    caixa('parede', (2.4, 0.12, 2.4), (0, y - 0.06 * eq.get('face', 1), 1.2), reboco, chanfro=0.0)
    return {}


def tapete(eq):
    """Tapete fino no chão."""
    borracha = material_simples('tapete', '#23262C', 0.95)
    x, y = eq.get('pos', (0, 0))
    caixa('tapete', (eq.get('largura', 0.62), eq.get('comprimento', 1.8), 0.008), (x, y, 0.004), borracha, chanfro=0.003)
    return {}


def banco(eq):
    estofado = material_simples('estofado', '#202228', 0.7)
    metal = material_simples('metal', '#4A4E57', 0.45, 0.6)
    x, y = eq.get('pos', (0, 0))
    comp = eq.get('comprimento', 1.2)
    alt = eq.get('altura', 0.44)
    larg = eq.get('largura', 0.30)  # mais largo para apoiar as duas mãos (flexão inclinada, mergulho)
    caixa('banco_estofado', (larg, comp, 0.08), (x, y, alt - 0.04), estofado, chanfro=0.025)
    caixa('banco_viga', (0.06, comp * 0.9, 0.05), (x, y, alt - 0.11), metal)
    for s in (1, -1):
        caixa('banco_pe', (0.05, 0.05, alt - 0.12), (x, y + s * comp * 0.38, (alt - 0.12) / 2), metal, chanfro=0.005)
        caixa('banco_base', (max(0.42, larg * 0.9), 0.06, 0.04), (x, y + s * comp * 0.38, 0.02), metal, chanfro=0.005)
    if eq.get('suporte'):
        ys = y + comp / 2 - 0.05
        for s in (1, -1):
            caixa('suporte_coluna', (0.05, 0.05, 1.15), (x + s * 0.55, ys, 0.575), metal, chanfro=0.005)
            caixa('suporte_gancho', (0.06, 0.09, 0.03), (x + s * 0.55, ys - 0.05, eq['suporte']), metal, chanfro=0.005)
        caixa('suporte_base', (1.2, 0.08, 0.04), (x, ys, 0.02), metal, chanfro=0.005)


def polia(eq):
    """Torre com pilha de pesos e polia baixa à frente. Devolve o que se move."""
    metal = material_simples('metal', '#4A4E57', 0.45, 0.6)
    placa = material_simples('anilha', '#2C2F36', 0.55)
    aco = material_simples('aco', '#B8BCC4', 0.32, 0.9)
    cabo_m = material_simples('cabo', '#15161A', 0.5)
    x, y = eq['pos']
    alt = 2.1
    for s in (1, -1):
        caixa('torre_coluna', (0.06, 0.06, alt), (x + s * 0.2, y, alt / 2), metal, chanfro=0.006)
        cilindro('guia', 0.008, alt - 0.2, aco, eixo='Z', pos=(x + s * 0.08, y, alt / 2))
    caixa('torre_topo', (0.52, 0.12, 0.06), (x, y, alt), metal, chanfro=0.006)
    caixa('torre_base', (0.6, 0.6, 0.05), (x, y, 0.025), metal, chanfro=0.006)
    pilha = bpy.data.objects.new('pilha', None)
    bpy.context.scene.collection.objects.link(pilha)
    for i in range(10):
        caixa('placa', (0.3, 0.12, 0.045), (x, y, 0.1 + i * 0.05), placa, pai=pilha, chanfro=0.008)
    cilindro('pino', 0.006, 0.6, aco, eixo='Z', pai=pilha, pos=(x, y, 0.5))
    if eq.get('alta'):
        # Polia alta: um braço no topo leva o cabo até em cima da pessoa, com assento e apoio das coxas.
        braco = eq.get('braco', 0.75)
        pz = alt - 0.02
        py = y + braco
        caixa('braco_polia', (0.06, braco, 0.06), (x, y + braco / 2, alt + 0.02), metal, chanfro=0.006)
        cilindro('polia_baixa', 0.05, 0.03, aco, pos=(x, py, pz), verts=32)
        estofado = material_simples('estofado', '#202228', 0.7)
        ay = eq.get('assento_y', y + 0.82)
    if eq.get('alta') and eq.get('assento', True):
        caixa('assento', (0.4, 0.36, 0.08), (x, ay, eq.get('assento_z', 0.46)), estofado, chanfro=0.025)
        caixa('assento_coluna', (0.06, 0.06, 0.42), (x, ay, 0.21), metal, chanfro=0.005)
        caixa('assento_viga', (0.06, ay - y, 0.05), (x, (y + ay) / 2, 0.06), metal, chanfro=0.005)
        rz, ry = eq.get('rolo', (0.69, ay - 0.27))
        for s in (1, -1):
            cilindro('rolo', 0.06, 0.2, estofado, pos=(x + s * 0.13, ry, rz), verts=24)
        caixa('rolo_suporte', (0.05, 0.05, rz - 0.06), (x, ry - 0.05, (rz - 0.06) / 2), metal, chanfro=0.005)
    if eq.get('alta'):
        saida = Vector((x, py, pz - 0.05))
    else:
        # Polia baixa na frente da torre.
        pz = eq.get('altura', 0.18)  # mais alta para a puxada para o rosto e a remada sentada
        py = y + 0.24
        caixa('braco_polia', (0.05, 0.24, 0.05), (x, y + 0.12, pz), metal, chanfro=0.005)
        cilindro('polia_baixa', 0.045, 0.03, aco, pos=(x, py, pz), verts=32)
        saida = Vector((x, py + 0.02, pz + 0.04))
    cilindro('polia_alta', 0.05, 0.03, aco, pos=(x, y, alt - 0.08), verts=32)
    cabo_torre = cilindro('cabo_torre', 0.004, 1, cabo_m, eixo='Z')
    cabo = cilindro('cabo', 0.004, 1, cabo_m, eixo='Z')
    return {'pilha': pilha, 'cabo': cabo, 'cabo_torre': cabo_torre, 'saida': saida,
            'topo': Vector((x, y, alt - 0.08)), 'pilha_topo0': Vector((x, y, 0.1 + 9 * 0.05 + 0.03))}


CORES = {'metal': ('#4A4E57', 0.45, 0.6), 'aco': ('#B8BCC4', 0.32, 0.9), 'estofado': ('#202228', 0.7, 0.0),
         'anilha': ('#2C2F36', 0.55, 0.0)}


def forma(f, pai=None):
    """Uma peça descrita no JSON: caixa ou cilindro, com material pelo nome."""
    cor, rug, met = CORES[f.get('mat', 'metal')]
    mat = material_simples(f.get('mat', 'metal'), cor, rug, met)
    if f['forma'] == 'caixa':
        o = caixa('peca', f['tam'], f['pos'], mat, pai=pai, chanfro=f.get('chanfro', 0.01))
    elif f['forma'] == 'esfera':
        bpy.ops.mesh.primitive_uv_sphere_add(radius=f['raio'], segments=32, ring_count=16, location=(0, 0, 0))
        o = bpy.context.active_object
        o.name = 'peca'
        o.scale = f.get('escala', (1, 1, 1))
        bpy.ops.object.transform_apply(scale=True)
        o.location = f['pos']
        o.data.materials.append(mat)
        bpy.ops.object.shade_smooth()
        if pai:
            o.parent = pai
    else:
        o = cilindro('peca', f['raio'], f['comp'], mat, eixo=f.get('eixo', 'X'), pai=pai, pos=f['pos'], verts=f.get('verts', 32))
    if 'giro' in f:
        o.rotation_euler = [math.radians(g) for g in f['giro']]
    return o


CABOS = []


def pecas(eq):
    """Máquina montada no JSON. 'fixas': peças paradas. 'moveis': grupos com um pivô, que giram
    (pose['<nome>_giro'], graus) ou andam (pose['<nome>'], deslocamento) quadro a quadro."""
    for f in eq.get('fixas', []):
        forma(f)
    objs = {}
    for m in eq.get('moveis', []):
        centro = bpy.data.objects.new(m['nome'], None)
        bpy.context.scene.collection.objects.link(centro)
        centro.location = m['pivo']
        centro['pivo'] = list(m['pivo'])
        for f in m['partes']:
            forma(f, pai=centro)
        objs[m['nome']] = centro
    # Cabos que ligam um ponto fixo (polia no alto) a uma peça móvel (pegador): esticados a cada quadro.
    cabo_m = material_simples('cabo', '#15161A', 0.5)
    for c in eq.get('cabos', []):
        o = cilindro('cabo_peca', 0.004, 1, cabo_m, eixo='Z')
        CABOS.append((o, Vector(c['de']), c['ate']))
    return objs


def esticar(obj, a, b):
    """Coloca um cilindro de comprimento 1 (eixo Z) entre os pontos a e b."""
    d = b - a
    obj.location = (a + b) / 2
    obj.rotation_mode = 'QUATERNION'
    obj.rotation_quaternion = d.to_track_quat('Z', 'Y')
    obj.scale = (1, 1, d.length)


# ---------- Poses ----------

def facil(t):
    return 0.5 - 0.5 * math.cos(math.pi * t)


def mistura(a, b, t):
    if isinstance(a, str):
        return a  # nomes (ex.: objeto que a mão segura) não se misturam
    if isinstance(a, (int, float)):
        return a + (b - a) * t
    return [x + (y - x) * t for x, y in zip(a, b)]


def pose_em(poses, modo, fracao):
    """ida-e-volta: 0 → n → 0. ciclo: 0 → n e volta ao 0. Cada trecho leva o mesmo tempo."""
    seq = list(poses) if modo == 'ciclo' else list(poses) + list(poses[-2:0:-1])
    u = fracao * len(seq)
    i = int(u) % len(seq)
    j = (i + 1) % len(seq)
    t = facil(u - int(u))
    a, b = seq[i], seq[j]
    return {k: (mistura(a[k], b[k], t) if k in b else a[k]) for k in a}


BRACO, ANTEBRACO = 0.253, 0.267  # medidos no esqueleto (upperarm_l, lowerarm_l)


def cotovelo_estimado(ombro, mao, polo):
    d = mao - ombro
    L = max(1e-6, min(d.length, BRACO + ANTEBRACO - 1e-4))
    u = d.normalized()
    a = (BRACO ** 2 - ANTEBRACO ** 2 + L ** 2) / (2 * L)
    h = math.sqrt(max(0.0, BRACO ** 2 - a ** 2))
    w = polo - ombro
    w = w - u * w.dot(u)
    w = w.normalized() if w.length > 1e-6 else Vector((0, 0, -1))
    return ombro + u * a + w * h


PALMA = 1  # sinal do eixo Z da mão em relação à palma (conferido na prévia da flexão)


def aplicar(rig, h, cfg, p, objs, pegadas, quadro):
    pb = rig.pose.bones
    # Corpo todo: posição e giro na raiz; inclinação da bacia, coluna e cabeça.
    raiz = pb['Root']
    raiz.location = p.get('raiz', (0, 0, 0))
    gx, gy, gz = (math.radians(a) for a in p.get('raiz_giro', (0, 0, 0)))
    raiz.rotation_euler = (gx, gy, gz)
    pb['pelvis'].rotation_euler = (math.radians(p.get('bacia', 0)), 0, 0)
    tronco = p.get('tronco', 0)
    for nome, parte in (('spine_01', 0.3), ('spine_02', 0.35), ('spine_03', 0.35)):
        pb[nome].rotation_euler = (math.radians(tronco * parte), 0, 0)
    pb['neck_01'].rotation_euler = (math.radians(p.get('pescoco', 0)), 0, 0)
    pb['head'].rotation_euler = (math.radians(p.get('cabeca', 0)), 0, 0)
    for lado in ('l', 'r'):
        cl = p.get(f'clavicula_{lado}', 0)
        pb[f'clavicle_{lado}'].rotation_euler = (0, 0, math.radians(cl))
    if 'quadril_alvo' in p:
        # Motor por ângulos: põe o meio do quadril exatamente onde as pernas mandam.
        bpy.context.view_layer.update()
        mw = rig.matrix_world
        atual = (mw @ pb['thigh_l'].head + mw @ pb['thigh_r'].head) / 2
        raiz.location = Vector(raiz.location) + (Vector(p['quadril_alvo']) - atual)
    # Equipamento. Barra presa ao corpo (agachamento) ou solta, com posição própria.
    if 'barra' in objs and 'barra_presa' in cfg:
        bpy.context.view_layer.update()
        bp = cfg['barra_presa']
        M = rig.matrix_world @ pb[bp['osso']].matrix
        objs['barra'].location = M @ Vector(bp['offset'])
        objs['barra'].rotation_euler = (0, 0, 0)
    elif 'barra' in objs and 'polia' in objs:
        b = objs['barra']
        b.location = p['barra']
        d = (objs['polia']['saida'] - Vector(p['barra'])).normalized()
        x = Vector((1, 0, 0))
        z = -(d - x * d.dot(x)).normalized()
        y = z.cross(x)
        b.rotation_mode = 'XYZ'
        b.rotation_euler = Matrix((x, y, z)).transposed().to_euler()
    elif 'barra' in objs:
        b = objs['barra']
        b.location = p['barra']
        b.rotation_euler = [math.radians(a) for a in p.get('barra_giro', (0, 0, 0))]
    for nome in objs.get('moveis', ()):
        o = objs[nome]
        o.location = Vector(o['pivo']) + Vector(p.get(nome, (0, 0, 0)))
        o.rotation_euler = [math.radians(g) for g in p.get(f'{nome}_giro', (0, 0, 0))]
    for lado in ('l', 'r'):
        if f'halter_{lado}' in objs:
            b = objs[f'halter_{lado}']
            b.location = p[f'halter_{lado}']
            b.rotation_euler = [math.radians(a) for a in p.get(f'halter_{lado}_giro', (0, 0, 0))]
    # Pés.
    for lado in ('l', 'r'):
        if f'pe_{lado}' in p:
            e = bpy.data.objects[f'pe_{lado}']
            e.location = p[f'pe_{lado}']
            base = e['rot0']
            giro = Euler([math.radians(a) for a in p.get(f'pe_{lado}_giro', (0, 0, 0))]).to_quaternion()
            e.rotation_quaternion = giro @ Quaternion(base)
        for alvo in ('joelho', 'cotovelo'):
            if f'{alvo}_{lado}' in p:
                bpy.data.objects[f'{alvo}_{lado}'].location = p[f'{alvo}_{lado}']
    bpy.context.view_layer.update()
    # Polo do cotovelo preso ao tronco (cotovelo_tronco_<lado>): segue o corpo quando ele desce ou inclina.
    # O vetor é dado a partir do ombro, nos eixos do mundo com o tronco em pé (X lado, Y trás, Z cima).
    for lado in ('l', 'r'):
        if f'cotovelo_tronco_{lado}' in p:
            mw = rig.matrix_world
            ombro = mw @ pb[f'upperarm_{lado}'].head
            giro = (mw @ pb['spine_03'].matrix).to_quaternion() @ (mw @ pb['spine_03'].bone.matrix_local).to_quaternion().inverted()
            bpy.data.objects[f'cotovelo_{lado}'].location = ombro + giro @ Vector(p[f'cotovelo_tronco_{lado}'])
    bpy.context.view_layer.update()
    # Mãos: cada uma no seu ponto do cabo, com o punho virado para o ombro.
    for lado in ('l', 'r'):
        # Um objeto para as duas mãos (ex.: um halter no goblet): objeto_l = 'halter_r'.
        segura = objs.get(p.get(f'objeto_{lado}', '')) or objs.get(f'halter_{lado}') or objs.get('barra')
        if f'pega_{lado}' not in p or segura is None:
            continue
        b = segura.matrix_world
        # eixo_<lado>: direção do pegador no espaço do objeto (pegador vertical de máquina: [0, 0, 1]).
        eixo = (b.to_3x3() @ Vector(p.get(f'eixo_{lado}', (1, 0, 0)))).normalized()
        # ponto_<lado>: onde a mão segura, no espaço do objeto (pegadores de máquina, fora do pivô).
        ponto = b @ Vector(p.get(f'ponto_{lado}', (p[f'pega_{lado}'], 0, 0)))
        ombro = rig.matrix_world @ pb[f'upperarm_{lado}'].head
        # Punho reto: a mão se alinha ao antebraço. O cotovelo sai dos tamanhos do braço e do antebraço,
        # no plano que o polo do cotovelo define (o mesmo que a cinemática inversa vai usar).
        cotovelo = cotovelo_estimado(ombro, ponto, bpy.data.objects[f'cotovelo_{lado}'].location)
        z = cotovelo - ponto
        z = (z - eixo * z.dot(eixo)).normalized()
        dobra = math.radians(p.get(f'punho_{lado}', 0))
        z = (Matrix.Rotation(dobra, 3, eixo) @ z).normalized()
        x = eixo if p.get(f'sentido_{lado}', 1) > 0 else -eixo
        y = z.cross(x)
        G = Matrix.Identity(4)
        G.col[0][:3], G.col[1][:3], G.col[2][:3] = x, y, z
        G.translation = ponto
        M = G @ pegadas[lado].inverted()
        e = bpy.data.objects[f'mao_{lado}']
        e.location = M.translation
        e.rotation_quaternion = M.to_quaternion()
    segurando = 'barra' in objs or 'halter_l' in objs or 'halter_r' in objs or p.get('fechar') is not None
    humano.fechar_maos(rig, p.get('fechar', 1.0) if segurando else 0.0,
                       tuple(l for l in ('l', 'r') if f'pega_{l}' in p) or ('l', 'r'))
    for lado in ('l', 'r'):
        if f'pega_{lado}' not in p and f'mao_{lado}_livre' in p:
            e = bpy.data.objects[f'mao_{lado}']
            e.location = p[f'mao_{lado}_livre']
            # Giro da mão livre em graus (mundo), sobre a orientação de repouso. Ex.: palma no chão.
            if f'mao_{lado}_dedos' in p:
                # Mão apoiada: para onde apontam os dedos e para onde a palma olha (eixos do osso: Y dedos, Z palma).
                y = Vector(p[f'mao_{lado}_dedos']).normalized()
                z = Vector(p[f'mao_{lado}_palma'])
                z = (z - y * z.dot(y)).normalized() * PALMA
                x = y.cross(z)
                e.rotation_quaternion = Matrix((x, y, z)).transposed().to_quaternion()
            else:
                giro = Euler([math.radians(a) for a in p.get(f'mao_{lado}_giro', (0, 0, 0))]).to_quaternion()
                e.rotation_quaternion = giro @ Quaternion(e['rot0'])
    bpy.context.view_layer.update()
    # Polia: cabo até a manopla e pilha subindo com o quanto o cabo saiu.
    if 'polia' in objs:
        pol = objs['polia']
        argola = objs['barra'].matrix_world @ Vector((0, 0, -0.07))
        esticar(pol['cabo'], pol['saida'], argola)
        if 'comprimento0' not in pol:
            pol['comprimento0'] = (argola - pol['saida']).length
        sobe = max(0.0, (argola - pol['saida']).length - pol['comprimento0'])
        pol['pilha'].location = (0, 0, sobe)
        esticar(pol['cabo_torre'], pol['pilha_topo0'] + Vector((0, 0, sobe)), pol['topo'])
    for o, origem, alvo in CABOS:
        esticar(o, origem, bpy.data.objects[alvo].matrix_world.translation)
        for k in ('location', 'rotation_quaternion', 'scale'):
            o.keyframe_insert(k, frame=quadro)
    if 'cabo_livre' in objs:
        cabo, origem = objs['cabo_livre']
        esticar(cabo, origem, objs['barra'].matrix_world.translation)
    # Chaves deste quadro.
    for b in pb:
        b.keyframe_insert('location', frame=quadro)
        b.keyframe_insert('rotation_euler', frame=quadro)
    for nome in ('mao_l', 'mao_r', 'pe_l', 'pe_r', 'joelho_l', 'joelho_r', 'cotovelo_l', 'cotovelo_r'):
        o = bpy.data.objects[nome]
        o.keyframe_insert('location', frame=quadro)
        o.keyframe_insert('rotation_quaternion', frame=quadro)
    for o in bpy.data.objects:
        if o.name in ('barra', 'pilha', 'cabo', 'cabo_torre', 'halter_l', 'halter_r') or o.name in objs.get('moveis', ()):
            o.keyframe_insert('location', frame=quadro)
            if o.rotation_mode == 'QUATERNION':
                o.keyframe_insert('rotation_quaternion', frame=quadro)
            else:
                o.keyframe_insert('rotation_euler', frame=quadro)
            o.keyframe_insert('scale', frame=quadro)


def contornos(h):
    humano.contorno(h, 0.0055)
    for o in bpy.data.objects:
        if o.type == 'MESH' and o is not h and o.name != 'chao' and not o.name.startswith(('cabo', 'olho')):
            d = max(o.dimensions)
            if d > 0.03:
                humano.contorno(o, 0.004)


def montar(cfg, previa=False):
    limpar()
    CABOS.clear()
    humano.ESTILO['nome'] = cfg.get('estilo', 'realista')
    h, rig = humano.criar_humano(cfg.get('corpo', 'masculino'))
    humano.destacar(h, cfg['principais'], cfg['secundarios'])
    pegadas = {lado: medir_pegada(h, rig, lado) for lado in ('l', 'r')}
    for lado in ('l', 'r'):
        for alvo in ('pe', 'mao'):
            e = bpy.data.objects[f'{alvo}_{lado}']
            e['rot0'] = list(e.rotation_quaternion)
    if previa:
        cfg = dict(cfg, amostras=6)
    cena(cfg)
    objs = {}
    for eq in cfg.get('equipamento', []):
        t = eq['tipo']
        if t == 'barra':
            objs['barra'] = barra(eq)
            if 'cabo_ate' in eq:
                # Cabo do remo: sai do volante e vai até o meio da barra.
                objs['cabo_livre'] = (cilindro('cabo', 0.004, 1, material_simples('cabo', '#15161A', 0.5), eixo='Z'), Vector(eq['cabo_ate']))
        elif t == 'manopla':
            objs['barra'] = manopla(eq)
        elif t == 'corda':
            objs['barra'] = corda(eq)
        elif t == 'triangulo':
            objs['barra'] = triangulo(eq)
        elif t == 'banco':
            banco(eq)
        elif t == 'parede':
            parede(eq)
        elif t == 'tapete':
            tapete(eq)
        elif t == 'halteres':
            objs.update(halteres(eq))
        elif t == 'esteira':
            objs['esteira'] = esteira(eq)
        elif t == 'polia':
            objs['polia'] = polia(eq)
        elif t == 'pecas':
            m = pecas(eq)
            objs.update(m)
            objs['moveis'] = tuple(objs.get('moveis', ())) + tuple(m)
    # Cada pose herda o que não mudou da anterior.
    poses = []
    for q in cfg['poses']:
        poses.append({**(poses[-1] if poses else {}), **q})
    cfg = dict(cfg, poses=poses)
    sc = bpy.context.scene
    if cfg.get('motor') == 'angulos':
        # Ritmo de verdade: desce devagar, pausa curta, sobe mais rápido, pausa em cima.
        ritmo = cfg['ritmo']
        total = round(sum(d for _, d in ritmo) * FPS)
        sc.frame_start, sc.frame_end = 1, total
        base = cfg['poses'][0]
        for f in range(total):
            s_ = movimento.fase(ritmo, f / FPS)
            p = {**base, **movimento.pose_em_pe(cfg, s_)}
            aplicar(rig, h, cfg, p, objs, pegadas, f + 1)
        if humano.ESTILO['nome'] == 'ilustrado':
            contornos(h)
        return h, rig, total
    total = round(cfg['duracao'] * FPS)
    sc.frame_start, sc.frame_end = 1, total
    for f in range(total):
        p = pose_em(cfg['poses'], cfg.get('modo', 'ida-e-volta'), f / total)
        aplicar(rig, h, cfg, p, objs, pegadas, f + 1)
    if humano.ESTILO['nome'] == 'ilustrado':
        contornos(h)
    # Interpolação linear entre as chaves (cada quadro já tem a sua).
    for o in bpy.data.objects:
        if o.animation_data and o.animation_data.action:
            for fc in o.animation_data.action.fcurves if hasattr(o.animation_data.action, 'fcurves') else []:
                for k in fc.keyframe_points:
                    k.interpolation = 'LINEAR'
    return h, rig, total


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    previa = '--previa' in args
    args = [a for a in args if not a.startswith('--')]
    saida, ids = args[0], args[1:]
    os.makedirs(saida, exist_ok=True)
    for id_ in ids:
        cfg = json.load(open(os.path.join(PASTA, 'exercicios', f'{id_}.json'), encoding='utf8'))
        h, rig, total = montar(cfg, previa)
        sc = bpy.context.scene
        pasta = os.path.join(saida, id_)
        os.makedirs(pasta, exist_ok=True)
        quadros = [1, total // 4 + 1, total // 2 + 1] if previa else range(1, total + 1)
        # Ida e volta: a volta é a ida de trás para frente, então só metade dos quadros é renderizada.
        espelho = not previa and cfg.get('modo', 'ida-e-volta') == 'ida-e-volta'
        metade = total // 2 + 1
        for f in quadros:
            arquivo = os.path.join(pasta, f'q{f:03d}.png')
            if espelho and f > metade:
                shutil.copyfile(os.path.join(pasta, f'q{total - f + 2:03d}.png'), arquivo)
                continue
            if not previa and os.path.exists(arquivo):
                continue  # já renderizado (retomada)
            sc.frame_set(f)
            sc.render.filepath = arquivo
            bpy.ops.render.render(write_still=True)
        if previa:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.join(pasta, 'cena.blend'))


if __name__ == '__main__':
    main()
