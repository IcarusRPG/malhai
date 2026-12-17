# Motor de movimento por ângulos: o exercício diz quanto dobram tornozelo, joelho e quadril em cada fase,
# e aqui sai o corpo inteiro, coordenado, com os pés parados no chão.
#
# Por que assim: interpolar posições (quadril de um ponto a outro em linha reta, joelho puxado por um alvo)
# deixava o boneco "mole": cada junta chegava num tempo e os joelhos caíam para dentro. Interpolando os
# ângulos com a mesma curva de tempo, tornozelo, joelho, quadril e tronco andam juntos, como numa pessoa.
#
# Plano de cada perna: vertical, na direção dos dedos (pé virado para fora = joelho vai para fora junto).
# Ângulos de segmento medidos da vertical, positivos para a frente (-Y):
#   canela = tornozelo;  coxa = tornozelo - joelho;  tronco = coxa + quadril.
import math

# Medidas do corpo masculino do MPFB (conferidas no esqueleto: medidas.py).
CANELA = 0.442
COXA = 0.419
ALTURA_TORNOZELO = 0.071
QUADRIL_LARGURA = 0.109   # meia distância entre as cabeças do fêmur
TRONCO_BARRA = 0.50       # do quadril até a barra nas costas, ao longo do tronco
BARRA_ATRAS = 0.09        # a barra fica atrás da linha do tronco
MEIO_DO_PE = 0.07         # o meio do pé fica à frente do tornozelo


def suave(u):
    """Curva de tempo sem tranco no começo nem no fim."""
    u = max(0.0, min(1.0, u))
    return u * u * u * (u * (u * 6 - 15) + 10)


def fase(ritmo, t):
    """ritmo: [["desce", s], ["pausa", s], ["sobe", s], ["pausa", s]]. Devolve 0 (início) a 1 (fundo)."""
    total = sum(d for _, d in ritmo)
    t = t % total
    s = 0.0
    for nome, d in ritmo:
        if t <= d:
            u = t / d if d else 1.0
            if nome == 'desce':
                return suave(u)
            if nome == 'sobe':
                return 1 - suave(u)
            return s
        t -= d
        s = 1.0 if nome == 'desce' else 0.0 if nome == 'sobe' else s
    return s


def mistura(a, b, s):
    return a + (b - a) * s


def _alcance_vertical(lado_x):
    """A perna também abre para o lado (pé mais largo que o quadril): encurta um pouco a altura."""
    lat = abs(lado_x) - QUADRIL_LARGURA
    return math.sqrt(max(0.0, 1 - (lat / (CANELA + COXA)) ** 2))


def perna(tornozelo, joelho):
    """Deslocamento do quadril em relação ao tornozelo, no plano da perna: (para a frente, para cima)."""
    a = math.radians(tornozelo)
    c = math.radians(tornozelo - joelho)
    frente = CANELA * math.sin(a) + COXA * math.sin(c)
    cima = CANELA * math.cos(a) + COXA * math.cos(c)
    joelho_frente = CANELA * math.sin(a)
    joelho_cima = CANELA * math.cos(a)
    return frente, cima, joelho_frente, joelho_cima


def tornozelo_equilibrado(joelho, quadril, abertura, mn=-5.0, mx=50.0):
    """Escolhe o tornozelo para a barra ficar em cima do meio do pé (equilíbrio de quem agacha com carga)."""
    cos_ab = math.cos(math.radians(abertura))

    def erro(a):
        frente, _, _, _ = perna(a, joelho)
        tr = math.radians(a - joelho + quadril)
        barra = frente * cos_ab + TRONCO_BARRA * math.sin(tr) - BARRA_ATRAS * math.cos(tr)
        return barra - MEIO_DO_PE

    lo, hi = mn, mx
    if erro(lo) > 0:
        return lo
    if erro(hi) < 0:
        return hi
    for _ in range(40):
        m = (lo + hi) / 2
        if erro(m) < 0:
            lo = m
        else:
            hi = m
    return (lo + hi) / 2


def pose_em_pe(cfg, s):
    """Pose do quadro para exercícios em pé com os dois pés no chão (agachamentos, terra, afundo...).
    cfg['angulos']: {'pes': {largura, y, abertura}, 'fases': [inicio, fundo], 'equilibrio': 'barra'|None}.
    Cada fase: joelho, quadril (graus) e, se quiser, tornozelo, coluna (parte do tronco que curva), olhar."""
    ang = cfg['angulos']
    pes = ang['pes']
    f0, f1 = ang['fases']
    k = mistura(f0['joelho'], f1['joelho'], s)
    h = mistura(f0['quadril'], f1['quadril'], s)
    ab = pes.get('abertura', 12)
    if ang.get('equilibrio') == 'barra':
        a = tornozelo_equilibrado(k, h, ab)
    else:
        a = mistura(f0.get('tornozelo', 0), f1.get('tornozelo', 0), s)
    tronco = a - k + h  # inclinação do tronco à frente
    p = {}
    y_pe = pes.get('y', 0.0)
    x_pe = pes['largura']
    centro_frente = 0.0
    centro_cima = 0.0
    for lado, sx in (('l', 1), ('r', -1)):
        r = math.radians(ab) * sx
        # direção dos dedos: -Y girado para fora
        dx, dy = math.sin(r), -math.cos(r)
        frente, cima, jf, jc = perna(a, k)
        cima *= _alcance_vertical(x_pe)
        jc *= _alcance_vertical(x_pe)
        tx, ty = sx * x_pe, y_pe
        p[f'pe_{lado}'] = [tx, ty, ALTURA_TORNOZELO]
        p[f'pe_{lado}_giro'] = [0, 0, sx * ab]
        joelho = (tx + dx * jf, ty + dy * jf, ALTURA_TORNOZELO + jc)
        # polo do joelho: bem à frente do joelho, na direção dos dedos (o joelho acompanha a ponta do pé)
        p[f'joelho_{lado}'] = [round(joelho[0] + dx * 1.2, 4), round(joelho[1] + dy * 1.2, 4), round(joelho[2] + 0.15, 4)]
        centro_frente += frente * math.cos(math.radians(ab)) / 2
        centro_cima += (ALTURA_TORNOZELO + cima) / 2
    p['quadril_alvo'] = [0.0, y_pe - centro_frente, centro_cima]
    coluna = mistura(f0.get('coluna', 0.12), f1.get('coluna', 0.12), s)  # quanto do tronco a coluna curva
    p['bacia'] = tronco * (1 - coluna)
    p['tronco'] = tronco * coluna
    olhar = mistura(f0.get('olhar', 0), f1.get('olhar', 0), s)  # graus abaixo do horizonte
    # Cabeça alinhada com a coluna, olhando um pouco à frente: o pescoço devolve parte da inclinação.
    p['pescoco'] = -0.55 * tronco + olhar * 0.5
    p['cabeca'] = -0.25 * tronco + olhar * 0.5
    p['_angulos'] = (round(a, 1), round(k, 1), round(h, 1), round(tronco, 1))
    return p
