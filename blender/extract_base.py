"""blender -b --disable-autoexec -P extract_base.py -- human_base_meshes_bundle.blend out.npz
Pulls the CC0 realistic female body, eyes and teeth from Blender's Human Base Meshes bundle (v1.4.1)."""
import bpy, numpy as np, sys
src, out = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=src, use_scripts=False)
sc = bpy.data.scenes.new('t'); bpy.context.window.scene = sc; D = {}
def grab(key, name, level=None):
    o = bpy.data.objects[name]
    if name not in sc.collection.objects: sc.collection.objects.link(o)
    o.hide_viewport = False
    for m in o.modifiers:
        if m.type == 'MULTIRES' and level is not None: m.levels = level
    bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh()
    D[key + '_v'] = np.array([o.matrix_world @ v.co for v in me.vertices]); F = [tuple(p.vertices) for p in me.polygons]
    D[key + '_f'] = np.array([f if len(f) == 4 else (*f, f[-1]) for f in F if len(f) in (3, 4)]); print(key, D[key + '_v'].shape, D[key + '_f'].shape, D[key + '_v'].min(0).round(3), D[key + '_v'].max(0).round(3))
grab('body', 'GEO-body_female_realistic', 1)
grab('eyeL', 'GEO-body_female_realistic.eye.L'); grab('eyeR', 'GEO-body_female_realistic.eye.R')
for o in bpy.data.objects:
    if o.type == 'MESH' and any(k in o.name.lower() for k in ('teeth', 'tooth', 'jaw', 'gum', 'tongue')): print('MOUTHPART', o.name, len(o.data.vertices), [round(x, 3) for x in o.dimensions], [round(x, 3) for x in o.matrix_world.translation], len(o.modifiers))
np.savez_compressed(out, **D)
