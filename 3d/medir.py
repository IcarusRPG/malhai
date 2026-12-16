import bpy, sys
bpy.ops.wm.open_mainfile(filepath=sys.argv[-2]); sc = bpy.context.scene; sc.frame_set(int(sys.argv[-1]))
rig = bpy.data.objects['Esqueleto']; mw = rig.matrix_world
for b in ('pelvis', 'spine_03', 'upperarm_l', 'upperarm_r', 'lowerarm_l', 'hand_l', 'neck_01', 'head', 'thigh_l', 'calf_l', 'foot_l'):
    pb = rig.pose.bones[b]; print('P', b, [round(c, 3) for c in mw @ pb.head], [round(c, 3) for c in mw @ pb.tail])
h = bpy.data.objects['Corpo']; dg = bpy.context.evaluated_depsgraph_get(); ev = h.evaluated_get(dg); me = ev.to_mesh()
zs = [v.co.z for v in me.vertices]; print('ZMIN', min(zs), 'ZMAX', max(zs))
print('BARRA', [round(c, 3) for c in bpy.data.objects['barra'].matrix_world.translation])
