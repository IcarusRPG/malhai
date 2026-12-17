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

    regioes = {m: [0.0] * n for m in MUSCULOS}
    for i in range(n):
        p, nv = pos[i], nor[i]
        ax = abs(p.x)
        f = nv.dot(FRENTE)
        tronco = membro(i, ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'clavicle_l', 'clavicle_r'])
        for lado in ('l', 'r'):
            regioes['quadriceps'][i] = max(regioes['quadriceps'][i], m_membro(i, lado, 'thigh', 0.12, 0.86, FRENTE, -0.35))
            regioes['posterior-coxa'][i] = max(regioes['posterior-coxa'][i], m_membro(i, lado, 'thigh', 0.18, 0.88, tras, 0.25))
            regioes['panturrilha'][i] = max(regioes['panturrilha'][i], m_membro(i, lado, 'calf', 0.06, 0.55, tras, -0.1))
            regioes['ombros'][i] = max(regioes['ombros'][i], m_membro(i, lado, 'upperarm', -0.15, 0.3, None, 0, 0.1))
            regioes['biceps'][i] = max(regioes['biceps'][i], m_membro(i, lado, 'upperarm', 0.34, 0.9, FRENTE, 0.4))
            regioes['triceps'][i] = max(regioes['triceps'][i], m_membro(i, lado, 'upperarm', 0.3, 0.92, tras, 0.05))
            regioes['antebraco'][i] = max(regioes['antebraco'][i], m_membro(i, lado, 'lowerarm', 0.06, 0.7, None, 0))
            # Lado l fica em +X: o lado de dentro da coxa esquerda aponta para -X.
            dentro = Vector((-1 if lado == 'l' else 1, 0, 0))
            regioes['adutores'][i] = max(regioes['adutores'][i], m_membro(i, lado, 'thigh', 0.04, 0.62, dentro, 0.35))
            regioes['abdutores'][i] = max(regioes['abdutores'][i], m_membro(i, lado, 'thigh', -0.12, 0.3, -dentro, 0.3))
        # Ombro: a parte de cima do deltoide fica pesada na clavícula.
        if ax > x_ombro * 0.78 and p.z > z_mamilo + 0.1 and membro(i, ['clavicle_l', 'clavicle_r', 'upperarm_l', 'upperarm_r']) > 0.4:
            regioes['ombros'][i] = max(regioes['ombros'][i], suave(x_ombro * 0.78, x_ombro * 0.9, ax))
        g = suave(0.3, 0.6, tronco + membro(i, ['thigh_l', 'thigh_r']) * 0.6)
        if g > 0:
            def elipse(cx, cz, rx, rz):
                d = ((ax - cx) / rx) ** 2 + ((p.z - cz) / rz) ** 2
                return suave(1.15, 0.7, d)
            frente = suave(0.05, 0.35, f)
            costas = suave(0.05, 0.35, -f)
            z_abd0, z_abd1 = z_coxa + 0.09, z_mamilo - 0.07
            regioes['core'][i] = g * frente * elipse(0, (z_abd0 + z_abd1) / 2, 0.11, (z_abd1 - z_abd0) / 2 + 0.02)
            regioes['peitoral'][i] = g * frente * elipse(0.085, z_mamilo + 0.04, 0.105, 0.085)
            regioes['lombar'][i] = g * costas * elipse(0, z_sp1 + 0.02, 0.085, 0.075)
            regioes['dorsais'][i] = g * suave(0.25, -0.1, f) * elipse(0.115, z_mamilo - 0.01, 0.085, 0.13)
            regioes['trapezio'][i] = g * costas * max(elipse(0, z_pescoco - 0.07, 0.15, 0.1), elipse(0, z_mamilo + 0.02, 0.05, 0.12))
            regioes['gluteos'][i] = suave(0.3, 0.6, membro(i, ['pelvis', 'thigh_l', 'thigh_r'])) * suave(0.1, 0.4, -f) * elipse(0.075, z_coxa - 0.045, 0.085, 0.095)
    # Pescoço: tudo que pesa no osso do pescoço, sem a cabeça.
    for i in range(n):
        regioes['pescoco'][i] = suave(0.35, 0.65, membro(i, ['neck_01'])) * suave(0.5, 0.2, pesos[i].get('head', 0.0))
    # Short: da cintura até um terço da coxa.
    short = [0.0] * n
    for i in range(n):
        p = pos[i]
        coxa = max(ao_longo(p, 'thigh_l')[0] if pesos[i].get('thigh_l', 0) > 0.3 else -1,
                   ao_longo(p, 'thigh_r')[0] if pesos[i].get('thigh_r', 0) > 0.3 else -1)
        if coxa >= -0.5:
            short[i] = suave(0.36, 0.32, coxa) * suave(z_sp1 + 0.03, z_sp1 + 0.01, p.z)
        elif p.z < z_sp1 + 0.03 and p.z > z_coxa - 0.2 and membro(i, ['pelvis', 'spine_01', 'thigh_l', 'thigh_r']) > 0.5:
            short[i] = suave(z_sp1 + 0.03, z_sp1 + 0.01, p.z)
    _REGIOES[h.name] = regioes  # guardado para trocar o destaque por exercício
    _atributo(h, 'short', short)
    _atributo(h, 'principal', [0.0] * n)
    _atributo(h, 'secundario', [0.0] * n)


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
            mr.inputs['From Min'].default_value = limiar - 0.04
            mr.inputs['From Max'].default_value = limiar + 0.04
            nt.links.new(attr(nome), mr.inputs['Value'])
            return mr.outputs['Result']
        cor = mix(nitido('short'), srgb('#D3D6DC'), srgb('#2B2E36'))
        cor = mix(nitido('secundario', 0.45), cor, srgb('#FFC98C'))
        cor = mix(nitido('principal', 0.45), cor, srgb('#FF8A1F'))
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
        # Calibrado (sonda polo.py): com -90 o joelho girava 38,5° para dentro do polo e "caía" para dentro.
        ik.pole_angle = math.radians(-128.5 if lado == 'l' else -51.5)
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
