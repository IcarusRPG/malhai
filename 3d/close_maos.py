import bpy, sys, math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2])
sc = bpy.context.scene; sc.frame_set(int(sys.argv[-1]))
cam = sc.camera; b = bpy.data.objects['barra'].matrix_world.translation
rig = bpy.data.objects['Esqueleto']
m = rig.matrix_world @ rig.pose.bones['hand_l'].tail
for nome, off in (('a', Vector((0.25, -0.35, 0.1))), ('b', Vector((0.2, 0.35, 0.15)))):
    cam.location = m + off; d = m - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 50
    sc.render.filepath = sys.argv[-2].replace('cena.blend', f'mao_{nome}.png'); bpy.ops.render.render(write_still=True)
