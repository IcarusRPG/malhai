import bpy, sys, math, os
sys.path.insert(0, os.path.dirname(__file__))
import humano
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
h, rig = humano.criar_humano()
humano.destacar(h, ['quadriceps', 'peitoral', 'biceps', 'gluteos', 'dorsais', 'panturrilha', 'trapezio'], ['core', 'ombros', 'triceps', 'lombar', 'posterior-coxa', 'antebraco'])
humano.fechar_maos(rig, 1.0)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True
sc.render.resolution_x = 640; sc.render.resolution_y = 640; sc.render.film_transparent = True
sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('m'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 0.25
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 50
for nome, loc, rot, e in [('key', (2.5, -2.5, 3), (50, 0, 45), 300), ('rim', (-2.5, 2, 2.5), (60, 0, -130), 200)]:
    l = bpy.data.lights.new(nome, 'AREA'); l.energy = e; l.size = 2; o = bpy.data.objects.new(nome, l); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]
saida = sys.argv[-1]
for nome, ang in [('frente', 0), ('costas', 180), ('lado', 90)]:
    a = math.radians(ang)
    cam.location = (2.4 * math.sin(a), -2.4 * math.cos(a), 1.15); cam.rotation_euler = (math.radians(90), 0, a)
    sc.render.filepath = f'{saida}/masc_{nome}.png'; bpy.ops.render.render(write_still=True)
