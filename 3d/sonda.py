import bpy, sys
from bl_ext.blender_org.mpfb.services.humanservice import HumanService
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
macro = {"gender": 1.0, "age": 0.5, "muscle": 0.85, "weight": 0.45, "proportions": 0.75, "height": 0.5,
         "cupsize": 0.5, "firmness": 0.5, "race": {"asian": 0.33, "caucasian": 0.33, "african": 0.33}}
h = HumanService.create_human(macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(h, "game_engine")
print("HUMANO", h.name, h.dimensions[:], len(h.data.vertices))
print("RIG", rig.name, [b.name for b in rig.data.bones])
print("VG", [g.name for g in h.vertex_groups][:200])
print("MODS", [(m.name, m.type) for m in h.modifiers])
print("SK", len(h.data.shape_keys.key_blocks) if h.data.shape_keys else 0)
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[-1])
