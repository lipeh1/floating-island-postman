"""在 Blender 后台打开源工程后执行。合并流程只影响内存中的临时副本。"""
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(bpy.data.filepath).resolve().parents[2]
target = root / '.local' / 'island.raw.glb'
target.parent.mkdir(parents=True, exist_ok=True)
scene = bpy.context.scene
graph = bpy.context.evaluated_depsgraph_get()
batches = []

# 保留集合名供拾取和动画使用，把同一集合内的小零件合批。
for group in scene.collection.children:
    vertices, faces, materials, slots = [], [], [], []
    for ob in group.all_objects:
        if ob.type != 'MESH' or ob.hide_render:
            continue
        evaluated = ob.evaluated_get(graph)
        mesh = evaluated.data
        offset = len(vertices)
        transform = evaluated.matrix_world.copy()
        # 角色和翅膀在源文件中组合摆放，导出时以各自的动作支点为原点。
        origin = (0, 0, 10) if group.name == "Glider" else (0, 0, 0)
        transform.translation -= Vector(group.get("export_origin", origin))
        vertices.extend(transform @ v.co for v in mesh.vertices)
        for poly in mesh.polygons:
            material = mesh.materials[poly.material_index]
            if material not in materials:
                materials.append(material)
            slots.append(materials.index(material))
            faces.append(tuple(i + offset for i in poly.vertices))
    if not vertices:
        continue
    mesh = bpy.data.meshes.new(group.name)
    mesh.from_pydata(vertices, [], faces)
    for material in materials:
        mesh.materials.append(material)
    mesh.polygons.foreach_set('material_index', slots)
    mesh.update()
    batches.append(bpy.data.objects.new(group.name, mesh))

bpy.ops.object.select_all(action='DESELECT')
for batch in batches:
    scene.collection.objects.link(batch)
    batch.select_set(True)

bpy.ops.export_scene.gltf(
    filepath=str(target), export_format='GLB', use_selection=True,
    export_cameras=False, export_lights=False, export_animations=False,
    export_texcoords=False, export_skins=False, export_morph=False,
    export_yup=True,
)
