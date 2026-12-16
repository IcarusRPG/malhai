import bpy, sys
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=sys.argv[-1])
rig = bpy.data.objects['Human.rig']; h = bpy.data.objects['Human']
for b in rig.data.bones:
    if b.name.split('_')[0] in ('index','middle','pinky','ring','thumb'): continue
    hd = rig.matrix_world @ b.head_local; tl = rig.matrix_world @ b.tail_local
    print(f"OSSO {b.name:12s} cabeca=({hd.x:.3f},{hd.y:.3f},{hd.z:.3f}) cauda=({tl.x:.3f},{tl.y:.3f},{tl.z:.3f}) roll_x={b.matrix_local.to_3x3().col[0][:]}")
for g in ('nipple','genitals','scalp','fingernails'):
    i = h.vertex_groups[g].index
    pts = [v.co for v in h.data.vertices if any(x.group == i and x.weight > 0.5 for x in v.groups)]
    if pts: print('GRUPO', g, (sum(pts, Vector())/len(pts))[:], min(p.z for p in pts), max(p.z for p in pts))
print('PARENT', h.parent, rig.location[:], h.location[:])
