# Corpo 3D do Malhaí: gerado pelo MPFB (MakeHuman, licença CC0) e preparado para os exercícios.
# - material cinza fosco, short escuro e regiões dos 13 músculos com borda suave;
# - cinemática inversa nas mãos e nos pés, com alvos e polos;
# - mãos que fecham em volta da barra.
# A pessoa olha para -Y. O lado esquerdo (_l) fica em +X.
import math
import bpy
from mathutils import Vector, Quaternion, Matrix
from bl_ext.blender_org.mpfb.services.humanservice import HumanService

# Corpo masculino atlético. A estrutura aceita outros corpos: basta outro dicionário.
CORPOS = {
    'masculino': {"gender": 1.0, "age": 0.5, "muscle": 0.95, "weight": 0.55, "proportions": 0.8, "height": 0.5,
                  "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.33, "caucasian": 0.33, "african": 0.33}},
    'feminino': {"gender": 0.0, "age": 0.5, "muscle": 0.85, "weight": 0.5, "proportions": 0.8, "height": 0.45,
                 "cupsize": 0.5, "firmness": 0.6, "race": {"asian": 0.33, "caucasian": 0.33, "african": 0.33}},
}

MUSCULOS = ['quadriceps', 'gluteos', 'posterior-coxa', 'panturrilha', 'core', 'lombar', 'peitoral', 'dorsais',
            'trapezio', 'ombros', 'biceps', 'triceps', 'antebraco', 'adutores', 'abdutores', 'pescoco']

FRENTE = Vector((0, -1, 0))
DEDOS = ['index', 'middle', 'ring', 'pinky']
_REGIOES = {}


def suave(a, b, x):
    """0 antes de a, 1 depois de b, transição suave entre os dois (aceita a > b, invertido)."""
    if a == b:
        return 1.0 if x >= a else 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def faixa(x, a, b, borda):
    """1 dentro de [a, b], caindo suavemente nas bordas."""
    return suave(a - borda, a + borda, x) * suave(b + borda, b - borda, x)


def criar_humano(corpo='masculino'):
    h = HumanService.create_human(macro_detail_dict=CORPOS[corpo])
    rig = HumanService.add_builtin_rig(h, "game_engine")
    h.name, rig.name = 'Corpo', 'Esqueleto'
    for p in h.data.polygons:
        p.use_smooth = True
    mascaras(h, rig)
    # Preserva o volume nas dobras: joelho e cotovelo não afinam (a pele não "derrete" ao dobrar).
    for m in h.modifiers:
        if m.type == 'ARMATURE':
            m.use_deform_preserve_volume = True
    sub = h.modifiers.new('Suavizar', 'SUBSURF')
    sub.levels, sub.render_levels = 0, 1
    h.data.materials.append(material_corpo())
    preparar_ik(rig)
    return h, rig


# ---------- Máscaras dos músculos ----------

def _geometria_em_repouso(h):
    """Posições e normais com os ajustes do corpo, sem modificadores (mesmos índices da malha)."""
    estados = [(m, m.show_viewport) for m in h.modifiers]
    for m, _ in estados:
        m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get()
    ev = h.evaluated_get(dg)
    me = ev.to_mesh()
    pos = [h.matrix_world @ v.co for v in me.vertices]
    nor = [(h.matrix_world.to_3x3() @ v.normal).normalized() for v in me.vertices]
    ev.to_mesh_clear()
    for m, s in estados:
        m.show_viewport = s
    return pos, nor


def mascaras(h, rig):
    pos, nor = _geometria_em_repouso(h)
    n = len(pos)
    nomes_grupo = {g.index: g.name for g in h.vertex_groups}
    pesos = [{} for _ in range(n)]
    for v in h.data.vertices:
        for g in v.groups:
            pesos[v.index][nomes_grupo[g.group]] = g.weight

    def osso(nome):
        b = rig.data.bones[nome]
        return rig.matrix_world @ b.head_local, rig.matrix_world @ b.tail_local

    def membro(i, ossos):
        return sum(pesos[i].get(o, 0.0) for o in ossos)

    def ao_longo(p, nome):
        a, b = osso(nome)
        d = b - a
        L = d.length
        t = (p - a).dot(d) / (L * L)
        radial = (p - (a + d * t))
        return t, (radial.normalized() if radial.length > 1e-6 else Vector())

    z_mamilo = 1.198
    z_bacia = osso('pelvis')[0].z
    z_coxa = osso('thigh_l')[0].z
    z_sp1 = osso('spine_01')[0].z
    z_sp3 = osso('spine_03')[0].z
    z_pescoco = osso('neck_01')[0].z
    x_ombro = osso('upperarm_l')[0].x
    tras = -FRENTE

    def m_membro(i, lado, nome_osso, t0, t1, direcao, corte, borda=0.08):
        o = f'{nome_osso}_{lado}'
        w = suave(0.25, 0.6, membro(i, [o]))
        if w <= 0:
            return 0.0
        t, r = ao_longo(pos[i], o)
        if direcao is None:
            lado_ok = 1.0
        else:
            lado_ok = suave(corte - 0.25, corte + 0.15, r.dot(direcao))
        return w * faixa(t, t0, t1, borda) * lado_ok

    # Cada músculo é uma forma com distância assinada (metros, negativa por dentro). O valor gravado no
    # vértice cai em linha reta ao cruzar a borda; o material corta em 0,5. Assim a borda é uma curva limpa,
    # que não mostra os triângulos da malha.
    def campo(d, largura=0.06):
        return max(0.0, min(1.0, 0.5 - d / largura))

    def d_membro(i, lado, nome_osso, t0, t1, centro=None, meia=None):
        """Distância até uma faixa do membro: de t0 a t1 ao longo do osso e, se houver, um arco em volta
        dele (ângulo 0 = frente, +90° = para fora, -90° = para dentro, 180° = trás)."""
        o = f'{nome_osso}_{lado}'
        w = pesos[i].get(o, 0.0)
        if w < 0.15:
            return 1.0
        a, b = osso(o)
        L = (b - a).length
        t, r = ao_longo(pos[i], o)
        d = max((t0 - t) * L, (t - t1) * L, (0.5 - w) * 0.12)
        if centro is not None:
            fora = Vector((1 if lado == 'l' else -1, 0, 0))
            ang = math.atan2(r.dot(fora), r.dot(FRENTE))
            dif = abs((ang - centro + math.pi) % (2 * math.pi) - math.pi)
            raio = (pos[i] - (a + (b - a) * t)).length
            mw = meia(t) if callable(meia) else meia
            d = max(d, (dif - mw) * max(raio, 0.03))
        return d

    def d_elipse(x, z, cx, cz, rx, rz):
        return (math.sqrt(((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2) - 1) * min(rx, rz)

    def d_caixa(x, z, cx, cz, hx, hz, canto):
        qx, qz = abs(x - cx) - hx + canto, abs(z - cz) - hz + canto
        return math.hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - canto

    regioes = {m: [0.0] * n for m in MUSCULOS}
    linhas = [0.0] * n
    z_abd0, z_abd1 = z_sp1 - 0.01, z_mamilo - 0.03
    ombros = {lado: osso(f'upperarm_{lado}')[0] for lado in ('l', 'r')}
    for i in range(n):
        p, nv = pos[i], nor[i]
        ax = abs(p.x)
        f = nv.dot(FRENTE)
        D = {m: 1.0 for m in MUSCULOS}
        for lado in ('l', 'r'):
            quad = d_membro(i, lado, 'thigh', 0.12, 0.84, 0.1, lambda t: 0.45 + 0.6 * min(1.0, max(0.0, (t - 0.12) / 0.3)))
            vasto = d_membro(i, lado, 'thigh', 0.55, 0.9, -0.85, 0.6)  # gota do vasto medial, acima do joelho
            D['quadriceps'] = min(D['quadriceps'], quad, vasto)
            D['posterior-coxa'] = min(D['posterior-coxa'], d_membro(i, lado, 'thigh', 0.22, 0.88, math.pi, 1.0))
            D['adutores'] = min(D['adutores'], d_membro(i, lado, 'thigh', 0.04, 0.6, -math.pi / 2, 0.55))
            D['abdutores'] = min(D['abdutores'], d_membro(i, lado, 'thigh', -0.1, 0.32, math.pi / 2, 0.7))
            D['panturrilha'] = min(D['panturrilha'], d_membro(i, lado, 'calf', 0.08, 0.58, math.pi, lambda t: 1.4 - 1.2 * max(0.0, t - 0.35)))
            D['biceps'] = min(D['biceps'], d_membro(i, lado, 'upperarm', 0.32, 0.88, 0.0, 0.95))
            D['triceps'] = min(D['triceps'], d_membro(i, lado, 'upperarm', 0.25, 0.9, math.pi, 1.1))
            D['antebraco'] = min(D['antebraco'], d_membro(i, lado, 'lowerarm', 0.05, 0.62))
            # Deltoide: a "tampa" do ombro, uma esfera em volta da cabeça do úmero.
            c = ombros[lado] + Vector((0.025 if lado == 'l' else -0.025, 0, 0.005))
            braco = pesos[i].get(f'upperarm_{lado}', 0) + pesos[i].get(f'clavicle_{lado}', 0)
            D['ombros'] = min(D['ombros'], max((p - c).length - 0.075, (0.4 - braco) * 0.12))
        tronco = membro(i, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'clavicle_l', 'clavicle_r'])
        d_tr = (0.5 - tronco) * 0.12
        frente = (0.3 - f) * 0.1
        costas = (0.3 + f) * 0.1
        # Reto do abdome: faixa arredondada, um pouco mais estreita embaixo.
        meia_x = 0.06 + 0.02 * max(0.0, min(1.0, (p.z - z_abd0) / (z_abd1 - z_abd0)))
        D['core'] = max(d_caixa(ax, p.z, 0, (z_abd0 + z_abd1) / 2, meia_x, (z_abd1 - z_abd0) / 2, 0.04), frente, d_tr)
        D['peitoral'] = max(d_elipse(ax, p.z, 0.088, z_mamilo + 0.035, 0.1, 0.072), frente, d_tr)
        D['lombar'] = max(d_caixa(ax, p.z, 0.042, z_sp1 + 0.03, 0.026, 0.1, 0.02), costas, d_tr)
        D['dorsais'] = max(d_elipse(ax, p.z, 0.12, z_mamilo - 0.03, 0.075, 0.12), (f - 0.15) * 0.1, d_tr)
        D['trapezio'] = max(min(d_elipse(ax, p.z, 0, z_pescoco - 0.055, 0.14, 0.075),
                                d_elipse(ax, p.z, 0, z_mamilo + 0.01, 0.045, 0.13)), costas, d_tr)
        quadril = membro(i, ['pelvis', 'thigh_l', 'thigh_r'])
        D['gluteos'] = max(d_elipse(ax, p.z, 0.08, z_coxa - 0.05, 0.1, 0.105), (0.03 - p.y) * 0.8, (0.5 - quadril) * 0.12)
        D['pescoco'] = max((0.5 - pesos[i].get('neck_01', 0.0)) * 0.12, (pesos[i].get('head', 0.0) - 0.35) * 0.12)
        for m in MUSCULOS:
            regioes[m][i] = campo(D[m])
        # Divisões do reto do abdome: linha do meio e três faixas de tendão (só aparecem com o músculo pintado).
        if D['core'] < 0.03:
            alt = z_abd1 - z_abd0
            dl = min(ax - 0.0035, *(abs(p.z - (z_abd0 + alt * k)) - 0.003 for k in (0.42, 0.66, 0.88)))
            linhas[i] = max(linhas[i], campo(max(dl, D['core'] + 0.006), 0.012))
    # Short: da cintura até um terço da coxa, também por distância.
    z_cintura = z_sp1 + 0.02
    short = [0.0] * n
    for i in range(n):
        p = pos[i]
        d = 1.0
        for lado in ('l', 'r'):
            o = f'thigh_{lado}'
            if pesos[i].get(o, 0) > 0.3:
                a, b = osso(o)
                d = min(d, max((ao_longo(p, o)[0] - 0.34) * (b - a).length, p.z - z_cintura))
        if membro(i, ['pelvis', 'spine_01']) > 0.5 and p.z > z_coxa - 0.2:
            d = min(d, p.z - z_cintura)
        short[i] = campo(d, 0.04)
    rosto(h, rig, pos, nor, pesos)
    _REGIOES[h.name] = regioes  # guardado para trocar o destaque por exercício
    _atributo(h, 'short', short)
    _atributo(h, 'linhas', linhas)
    _atributo(h, 'principal', [0.0] * n)
    _atributo(h, 'secundario', [0.0] * n)


def rosto(h, rig, pos, nor, pesos):
    """Rosto ilustrado: globos dos olhos com íris, cabelo curto e sobrancelhas pintados, e contorno fino
    dentro do rosto (nariz e boca não viram riscos pretos)."""
    n = len(pos)
    olhos = {}
    for lado in ('l', 'r'):
        pts = [pos[i] for i in range(n) if pesos[i].get(f'helper-{lado}-eye', 0) > 0.5]
        c = sum(pts, Vector()) / len(pts)
        olhos[lado] = (c, sum((q - c).length for q in pts) / len(pts))
    olho_z = (olhos['l'][0].z + olhos['r'][0].z) / 2
    olho_x = abs(olhos['l'][0].x)
    olho_y = olhos['l'][0].y
    cabeca = [i for i in range(n) if pesos[i].get('head', 0) > 0.8 and pesos[i].get('HelperGeometry', 0) < 0.5]
    topo = max(pos[i].z for i in cabeca)
    centro = Vector((0, olho_y + 0.085, olho_z))
    z_frente, z_lado, z_nuca = olho_z + 0.6 * (topo - olho_z), olho_z + 0.03, olho_z - 0.05

    def campo(d, largura):
        return max(0.0, min(1.0, 0.5 - d / largura))

    cabelo, sobr, peso = [0.0] * n, [0.0] * n, [1.0] * n
    for i in range(n):
        p = pos[i]
        wc = pesos[i].get('head', 0.0)
        if wc < 0.1 or pesos[i].get('HelperGeometry', 0) > 0.5:
            continue
        v = Vector((p.x, p.y - centro.y, 0))
        c = -v.y / v.length if v.length > 1e-6 else 0.0
        linha = z_lado + (z_frente - z_lado) * c if c > 0 else z_lado + (z_nuca - z_lado) * (-c)
        cabelo[i] = campo(max(linha - p.z, (0.5 - wc) * 0.1), 0.02)
        ax = abs(p.x)
        u = (ax - olho_x - 0.004) / 0.021
        cz = olho_z + 0.02 + 0.005 * (1 - u * u)
        d = (math.sqrt(u * u + ((p.z - cz) / 0.0042) ** 2) - 1) * 0.0042
        sobr[i] = campo(max(d, (0.4 - nor[i].dot(FRENTE)) * 0.05), 0.006)
        # Rosto: contorno com 15% da espessura (só a silhueta da cabeça continua marcada).
        no_rosto = p.y < olho_y + 0.035 and olho_z - 0.11 < p.z < olho_z + 0.045 and ax < 0.065
        if no_rosto:
            peso[i] = 0.15
    _atributo(h, 'cabelo', cabelo)
    _atributo(h, 'sobrancelha', sobr)
    g = h.vertex_groups.new(name='contorno_peso')
    for i in range(n):
        g.add([i], peso[i], 'REPLACE')
    # Globos dos olhos, presos ao osso da cabeça.
    m = material_olho()
    for lado, (c, r) in olhos.items():
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=r * 0.97, location=c)
        o = bpy.context.active_object
        o.name = f'olho_{lado}'
        for f in o.data.polygons:
            f.use_smooth = True
        o.data.materials.append(m)
        o.parent = rig
        o.parent_type = 'BONE'
        o.parent_bone = 'head'
        bpy.context.view_layer.update()
        o.matrix_world = Matrix.Translation(c)


def material_olho():
    m = bpy.data.materials.new('Olho')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nm = nt.nodes.new('ShaderNodeVectorMath')
    nm.operation = 'NORMALIZE'
    nt.links.new(tc.outputs['Object'], nm.inputs[0])
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = (0, -1, 0)
    nt.links.new(nm.outputs['Vector'], dot.inputs[0])
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    rampa.color_ramp.interpolation = 'CONSTANT'
    els = rampa.color_ramp.elements
    els[0].position, els[0].color = 0.0, srgb('#ECEDEF')
    els[1].position, els[1].color = 0.87, srgb('#5A4232')
    e = els.new(0.965)
    e.color = srgb('#121214')
    nt.links.new(dot.outputs['Value'], rampa.inputs['Fac'])
    if ESTILO['nome'] == 'ilustrado':
        nt.links.new(_toon(nt, cor_socket=rampa.outputs['Color'], faixas=(0.85, 0.95, 1.0)), out.inputs['Surface'])
    else:
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        nt.links.new(rampa.outputs['Color'], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = 0.3
        nt.links.new(b.outputs['BSDF'], out.inputs['Surface'])
    return m


def _atributo(h, nome, valores):
    a = h.data.attributes.get(nome) or h.data.attributes.new(nome, 'FLOAT', 'POINT')
    a.data.foreach_set('value', valores)


def destacar(h, principais, secundarios):
    reg = _REGIOES[h.name]
    n = len(h.data.vertices)
    p = [0.0] * n
    s = [0.0] * n
    for m in principais:
        v = reg[m]
        p = [max(a, b) for a, b in zip(p, v)]
    for m in secundarios:
        v = reg[m]
        s = [max(a, b) for a, b in zip(s, v)]
    _atributo(h, 'principal', p)
    _atributo(h, 'secundario', s)


# ---------- Materiais ----------

def srgb(hexa):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(int(hexa[1:3], 16)), lin(int(hexa[3:5], 16)), lin(int(hexa[5:7], 16)), 1)


ESTILO = {'nome': 'realista'}  # 'ilustrado': cores chapadas com faixas de luz e contorno (Eevee)


def _toon(nt, cor_socket=None, cor=None, faixas=(0.62, 0.84, 1.0)):
    """Luz em 3 faixas (sombra, meio, luz) multiplicando a cor; sai como emissão (não depende da exposição)."""
    dif = nt.nodes.new('ShaderNodeBsdfDiffuse')
    rgb = nt.nodes.new('ShaderNodeShaderToRGB')
    nt.links.new(dif.outputs['BSDF'], rgb.inputs['Shader'])
    rampa = nt.nodes.new('ShaderNodeValToRGB')
    rampa.color_ramp.interpolation = 'CONSTANT'
    els = rampa.color_ramp.elements
    els[0].position, els[0].color = 0.0, (faixas[0],) * 3 + (1,)
    els[1].position, els[1].color = 0.08, (faixas[1],) * 3 + (1,)
    e = els.new(0.3)
    e.color = (faixas[2],) * 3 + (1,)
    nt.links.new(rgb.outputs['Color'], rampa.inputs['Fac'])
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type = 'RGBA'
    mul.blend_type = 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1.0
    nt.links.new(rampa.outputs['Color'], mul.inputs['A'])
    if cor_socket is not None:
        nt.links.new(cor_socket, mul.inputs['B'])
    else:
        mul.inputs['B'].default_value = cor
    emi = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(mul.outputs['Result'], emi.inputs['Color'])
    return emi.outputs['Emission']


def material_contorno():
    m = bpy.data.materials.get('Contorno')
    if m:
        return m
    m = bpy.data.materials.new('Contorno')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    emi = nt.nodes.new('ShaderNodeEmission')
    emi.inputs['Color'].default_value = srgb('#0B0C0F')
    # A casca do contorno não pode fazer sombra no corpo: para os raios de sombra ela é transparente.
    caminho = nt.nodes.new('ShaderNodeLightPath')
    tr = nt.nodes.new('ShaderNodeBsdfTransparent')
    mx = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(caminho.outputs['Is Shadow Ray'], mx.inputs['Fac'])
    nt.links.new(emi.outputs['Emission'], mx.inputs[1])
    nt.links.new(tr.outputs['BSDF'], mx.inputs[2])
    nt.links.new(mx.outputs['Shader'], out.inputs['Surface'])
    m.use_backface_culling = True
    m.use_transparent_shadow = True
    return m


def contorno(obj, espessura=0.006):
    """Contorno pelo casco invertido: uma cópia um pouco maior, de dentro para fora, só com o verso visível."""
    obj.data.materials.append(material_contorno())
    mod = obj.modifiers.new('Contorno', 'SOLIDIFY')
    mod.thickness = -espessura
    mod.offset = 1.0
    mod.use_flip_normals = True
    mod.use_rim = False
    mod.material_offset = len(obj.data.materials) - 1
    if 'contorno_peso' in obj.vertex_groups:
        mod.vertex_group = 'contorno_peso'
        mod.thickness_vertex_group = 0.0
    for mat in obj.data.materials[:-1]:
        if mat:
            mat.use_backface_culling = True


def material_corpo():
    m = bpy.data.materials.new('Corpo')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.inputs['Roughness'].default_value = 0.62
    bsdf.inputs['Specular IOR Level'].default_value = 0.35

    def attr(nome):
        a = nt.nodes.new('ShaderNodeAttribute')
        a.attribute_name = nome
        return a.outputs['Fac']

    def mix(fator, a, b):
        mx = nt.nodes.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        nt.links.new(fator, mx.inputs['Factor'])
        if isinstance(a, tuple):
            mx.inputs['A'].default_value = a
        else:
            nt.links.new(a, mx.inputs['A'])
        mx.inputs['B'].default_value = b
        return mx.outputs['Result']

    # O short vem antes: o glúteo destacado aparece por cima dele.
    cor = mix(attr('short'), srgb('#7F838B'), srgb('#24262C'))
    cor = mix(attr('secundario'), cor, srgb('#F2C894'))
    if ESTILO['nome'] == 'ilustrado':
        def nitido(nome, limiar=0.5):
            # Borda nítida, como numa ilustração: a máscara suave vira recorte limpo.
            mr = nt.nodes.new('ShaderNodeMapRange')
            mr.inputs['From Min'].default_value = limiar - 0.03
            mr.inputs['From Max'].default_value = limiar + 0.03
            nt.links.new(attr(nome), mr.inputs['Value'])
            return mr.outputs['Result']
        cor = mix(nitido('short'), srgb('#D3D6DC'), srgb('#2B2E36'))
        cor = mix(nitido('secundario'), cor, srgb('#FFB463'))
        cor = mix(nitido('principal'), cor, srgb('#FF8A1F'))
        # Linhas do músculo: um tom mais escuro, só onde há destaque.
        destaque = nt.nodes.new('ShaderNodeMath')
        destaque.operation = 'MAXIMUM'
        nt.links.new(nitido('principal'), destaque.inputs[0])
        nt.links.new(nitido('secundario'), destaque.inputs[1])
        so = nt.nodes.new('ShaderNodeMath')
        so.operation = 'MULTIPLY'
        nt.links.new(destaque.outputs[0], so.inputs[0])
        nt.links.new(nitido('linhas'), so.inputs[1])
        escuro = nt.nodes.new('ShaderNodeMix')
        escuro.data_type = 'RGBA'
        escuro.blend_type = 'MULTIPLY'
        escuro.inputs['B'].default_value = srgb('#C96A1E')
        nt.links.new(so.outputs[0], escuro.inputs['Factor'])
        nt.links.new(cor, escuro.inputs['A'])
        cor = escuro.outputs['Result']
        cor = mix(nitido('cabelo'), cor, srgb('#2E2926'))
        cor = mix(nitido('sobrancelha'), cor, srgb('#2E2926'))
        nt.links.new(_toon(nt, cor_socket=cor, faixas=(0.62, 0.83, 1.0)), out.inputs['Surface'])
        return m
    cor = mix(attr('principal'), cor, srgb('#FF9A1F'))
    nt.links.new(cor, bsdf.inputs['Base Color'])
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m


def material_simples(nome, hexa, rugosidade=0.5, metal=0.0):
    chave = ('il_' if ESTILO['nome'] == 'ilustrado' else '') + nome
    m = bpy.data.materials.get(chave)
    if m:
        return m
    m = bpy.data.materials.new(chave)
    m.use_nodes = True
    if ESTILO['nome'] == 'ilustrado':
        # Equipamento chapado; o metal fica um pouco mais claro para separar do estofado.
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        cor = {'aco': '#B9BEC7', 'metal': '#7C828D', 'anilha': '#3A3E47', 'estofado': '#2E3139', 'borda': '#4A4F59',
               'lona': '#24272E', 'parede': '#30333A', 'tapete': '#2A2D34', 'cabo': '#15161A'}.get(nome, hexa)
        nt.links.new(_toon(nt, cor=srgb(cor), faixas=(0.55, 0.8, 1.0)), out.inputs['Surface'])
        return m
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = srgb(hexa)
    b.inputs['Roughness'].default_value = rugosidade
    b.inputs['Metallic'].default_value = metal
    return m


# ---------- Cinemática inversa ----------

def _vazio(nome, pos):
    e = bpy.data.objects.new(nome, None)
    e.empty_display_size = 0.05
    e.location = pos
    bpy.context.scene.collection.objects.link(e)
    return e


def preparar_ik(rig):
    """Alvos em mundo para mãos e pés, polos para cotovelos e joelhos, e base para o quadril."""
    bpy.context.view_layer.objects.active = rig
    mw = rig.matrix_world
    for lado, sx in (('l', 1), ('r', -1)):
        mao = rig.data.bones[f'hand_{lado}']
        pe = rig.data.bones[f'foot_{lado}']
        alvo_mao = _vazio(f'mao_{lado}', mw @ mao.head_local)
        alvo_mao.rotation_mode = 'QUATERNION'
        alvo_mao.rotation_quaternion = (mw @ mao.matrix_local).to_quaternion()
        alvo_pe = _vazio(f'pe_{lado}', mw @ pe.head_local)
        alvo_pe.rotation_mode = 'QUATERNION'
        alvo_pe.rotation_quaternion = (mw @ pe.matrix_local).to_quaternion()
        polo_cot = _vazio(f'cotovelo_{lado}', Vector((0.45 * sx, 0.5, 1.2)))
        polo_joe = _vazio(f'joelho_{lado}', Vector((0.15 * sx, -0.6, 0.5)))
        pb = rig.pose.bones
        ik = pb[f'lowerarm_{lado}'].constraints.new('IK')
        ik.target, ik.pole_target, ik.chain_count = alvo_mao, polo_cot, 2
        ik.pole_angle = math.radians(-90)
        cr = pb[f'hand_{lado}'].constraints.new('COPY_ROTATION')
        cr.target = alvo_mao
        ik = pb[f'calf_{lado}'].constraints.new('IK')
        ik.target, ik.pole_target, ik.chain_count = alvo_pe, polo_joe, 2
        # Joelho é dobradiça: só dobra no eixo X do osso da canela. Sem a trava, a cinemática inversa dobrava
        # num plano torto e a coxa girava ~40° para fora. Ângulo do polo calibrado pela sonda torcao.py.
        canela = pb[f'calf_{lado}']
        canela.lock_ik_y = canela.lock_ik_z = True
        ik.pole_angle = math.radians(-120 if lado == 'l' else -60)
        cr = pb[f'foot_{lado}'].constraints.new('COPY_ROTATION')
        cr.target = alvo_pe
    for b in rig.pose.bones:
        b.rotation_mode = 'XYZ'


def fechar_maos(rig, quanto=1.0, lados=('l', 'r')):
    """Dobra os dedos em volta de um cabo. quanto: 0 aberta, 1 fechada."""
    pb = rig.pose.bones
    for lado in lados:
        for d in DEDOS:
            for j, ang in ((1, 62), (2, 78), (3, 55)):
                b = pb[f'{d}_0{j}_{lado}']
                b.rotation_euler = (math.radians(ang * quanto), 0, 0)
        for j, ang in ((1, 25), (2, 50), (3, 45)):
            b = pb[f'thumb_0{j}_{lado}']
            b.rotation_euler = (math.radians(ang * quanto), 0, 0)
