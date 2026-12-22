"""Generate metre-scale trailer. Run from repository root with bpy 4.3."""
import bpy as b
from math import pi, atan
from pathlib import Path

b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = 'CYCLES'
materials = {}


def part(name, pos, size, finish='steel', angle=0, cylinder=False):
    x, y, z = pos
    if cylinder:
        b.ops.mesh.primitive_cylinder_add(vertices=40, radius=size[0]/2, depth=size[2])
    else:
        b.ops.mesh.primitive_cube_add(size=1)
    obj = b.context.object
    obj.name = name
    obj.location = x, -z, y
    if cylinder:
        obj.rotation_euler.x = pi/2
    else:
        obj.dimensions = size[0], size[2], size[1]
        b.ops.object.transform_apply(location=False, rotation=False, scale=True)
        obj.rotation_euler.y = -angle
    if finish not in materials:
        mat = b.data.materials.new(finish)
        mat.use_nodes = True
        node = mat.node_tree.nodes['Principled BSDF']
        grey = dict(steel=.32, paint=.18, rubber=.025, dark=.06, glass=.018)[finish]
        node.inputs['Base Color'].default_value = (grey, grey*1.04, grey*1.1, 1)
        node.inputs['Metallic'].default_value = .58 if finish == 'steel' else .12
        node.inputs['Roughness'].default_value = .19 if finish == 'glass' else .48
        materials[finish] = mat
    obj.data.materials.append(materials[finish])
    bevel = obj.modifiers.new('Rolled edge', 'BEVEL')
    bevel.width = min(.009, min(size)*.14)
    bevel.segments = 2
    obj.modifiers.new('Normals', 'WEIGHTED_NORMAL')


part('Body', (0,1.95,0), (10,2.7,2.438), 'paint')
for s in (-1,1):
    for y in (.63,3.27):
        part('Sill', (0,y,s*1.23),(10,.075,.04))
        part('End cap', (s*5,y,0),(.05,.075,2.44))
    part('Chassis', (0,.51,s*.92),(9.98,.17,.12))
    for i in range(31):
        part('Bolt', ((i-15)*.32,.52,s*.99),(.03,.03,.025),'dark',cylinder=True)
    for x in (-.41,.41):
        for d,w,z,m in [(.75,.24,.99,'rubber'),(.44,.25,.99,'steel'),(.34,.26,.99,'dark'),(.21,.28,.99,'steel'),(.12,.31,.99,'dark')]:
            part('Wheel', (x,.375,z*s),(d,d,w),m,cylinder=True)
    for end in (-1,1):
        x=end*4.52
        part('Corner',(end*4.97,1.95,s*1.235),(.068,2.7,.04))
        part('Foot',(x,.021,s*.92),(.29,.042,.17))
        for a in (-1,1):
            part('Jack',(x+.16*a,.25,s*.92),(.56,.055,.064),'steel',a*atan(1.38))
part('Service door',(-5.03,1.77,0),(.08,2.24,.94))
part('Door light',(-5.08,2.15,0),(.03,.94,.46),'glass')
part('Handle',(-5.1,1.61,.35),(.08,.035,.16))
part('Portal',(0,1.84,-1.25),(3.62,2.43,.08))
for x in (-.86,.86):
    part('Glazing',(x,1.9,-1.3),(1.64,2.16,.045),'glass')
    part('Pull',(x*.18,1.61,-1.36),(.04,.52,.06))
part('Raised hatch',(0,3.06,-2.27),(3.66,.08,2.1))
for i in range(4):
    part('Tread',(.82,.16*(4-i)-.025,-1.62-i*.3),(1.54,.05,.31))
for x in (.12,1.52):
    for i in range(4):
        part('Riser',(x,.16*(4-i)-.11,-1.62-i*.3),(.06,.17,.31))
    part('Support',(x,.27,-1.58),(.06,.54,.06))
b.ops.wm.save_as_mainfile(filepath=str(Path('.codex-tmp/trailer.blend').resolve()))
b.ops.export_scene.gltf(filepath=str(Path('public/trailer.glb').resolve()), export_apply=True)
