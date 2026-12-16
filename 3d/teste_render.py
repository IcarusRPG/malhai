import bpy, sys, time, math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
h = bpy.data.objects['Human']
lips = h.vertex_groups['lips'].index
pts = [h.matrix_world @ v.co for v in h.data.vertices if any(g.group == lips for g in v.groups)]
c = sum(pts, Vector()) / len(pts)
print("LIPS", c[:])
sc = bpy.context.scene
cam_data = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_data); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (3.2, -3.2, 1.3); cam.rotation_euler = (math.radians(85), 0, math.radians(45)); cam_data.lens = 45
l = bpy.data.lights.new('key', 'AREA'); l.energy = 600; l.size = 2; lo = bpy.data.objects.new('key', l); sc.collection.objects.link(lo)
lo.location = (3, 1, 3); lo.rotation_euler = (math.radians(45), math.radians(40), 0)
sc.render.resolution_x = sc.render.resolution_y = 640
sc.render.film_transparent = True
for eng in sys.argv[-1].split(','):
    sc.render.engine = eng
    if eng == 'CYCLES':
        sc.cycles.samples = 32; sc.cycles.use_denoising = True
        prefs = bpy.context.preferences.addons['cycles'].preferences
        try:
            prefs.compute_device_type = 'OPTIX'; prefs.get_devices()
        except Exception as e: print('sem optix', e)
        devs = [(d.name, d.type) for d in prefs.devices]; print('DEVS', devs)
        gpu = any(d.type != 'CPU' for d in prefs.devices)
        for d in prefs.devices: d.use = True
        sc.cycles.device = 'GPU' if gpu else 'CPU'
    t = time.time()
    sc.render.filepath = sys.argv[-2].replace('sonda.blend', f'teste_{eng}.png')
    bpy.ops.render.render(write_still=True)
    print("TEMPO", eng, round(time.time() - t, 1))
