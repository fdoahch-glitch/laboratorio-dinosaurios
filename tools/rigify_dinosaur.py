"""Blender/Rigify headless bridge. Builds a landmark-driven dinosaur metarig on a working GLB copy."""
import bpy, json, math, sys
from mathutils import Vector

def args_after_separator():
    raw = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    out = {}
    for i in range(0, len(raw), 2):
        if i + 1 < len(raw): out[raw[i].lstrip("-")] = raw[i + 1]
    return out

def gltf_to_blender(p):
    # glTF/Three Y-up to Blender Z-up, preserving the forward axis.
    return Vector((float(p[0]), -float(p[2]), float(p[1])))

def main():
    args = args_after_separator()
    source, output = args["input"], args["output"]
    landmarks = json.loads(args["landmarks"])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="rigify")
    if not hasattr(bpy.ops.pose, "rigify_generate"):
        raise RuntimeError("Rigify no está instalado o no se pudo activar en Blender")
    bpy.ops.import_scene.gltf(filepath=source)
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.parent]
    static_meshes = [o for o in meshes if not any(m.type == "ARMATURE" for m in o.modifiers)]
    if not static_meshes:
        raise RuntimeError("No hay mallas estáticas para enlazar; el rig fuente se conserva sin reescritura")
    by_id = {x["id"]: x for x in landmarks}
    if "root" not in by_id or len(by_id) < 4:
        raise RuntimeError("Se requieren landmarks anatómicos suficientes")
    children = {}
    for lm in landmarks:
        if lm.get("parent"):
            children.setdefault(lm["parent"], []).append(lm["id"])
    points = {key: gltf_to_blender(value["position"]) for key, value in by_id.items()}
    all_points = list(points.values())
    span = max((max(p[i] for p in all_points) - min(p[i] for p in all_points) for i in range(3)), default=1.0)
    epsilon = max(span * 0.025, 0.02)

    arm_data = bpy.data.armatures.new("DinoRigify_Metarig")
    meta = bpy.data.objects.new("DinoRigify_Metarig", arm_data)
    bpy.context.collection.objects.link(meta)
    bpy.context.view_layer.objects.active = meta
    meta.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    edit = arm_data.edit_bones
    created = {}
    for lm in landmarks:
        bone = edit.new(lm["id"])
        head = points[lm["id"]]
        child_ids = children.get(lm["id"], [])
        if child_ids:
            tail = points[child_ids[0]]
        else:
            tail = head + Vector((0, 0, epsilon))
        if (tail - head).length < epsilon * 0.1:
            tail = head + Vector((0, 0, epsilon))
        bone.head, bone.tail = head, tail
        parent_id = lm.get("parent")
        if parent_id and parent_id in created:
            bone.parent = created[parent_id]
        bone.use_connect = False
        created[lm["id"]] = bone
    bpy.ops.object.mode_set(mode="OBJECT")
    for lm in landmarks:
        pb = meta.pose.bones.get(lm["id"])
        if pb:
            pb.rigify_type = "basic.raw_copy"
    bpy.context.view_layer.objects.active = meta
    meta.select_set(True)
    bpy.ops.object.mode_set(mode="POSE")
    bpy.ops.pose.rigify_generate()
    bpy.ops.object.mode_set(mode="OBJECT")
    rig = bpy.data.objects.get("rig")
    if rig is None or rig.type != "ARMATURE":
        raise RuntimeError("Rigify no generó el armature final")
    bpy.data.objects.remove(meta, do_unlink=True)

    bpy.ops.object.select_all(action="DESELECT")
    for mesh in static_meshes:
        mesh.select_set(True)
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    try:
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    except Exception as exc:
        raise RuntimeError("Rigify generó el esqueleto, pero el auto-weight falló: " + str(exc))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in bpy.context.scene.objects:
        if obj.type in ("MESH", "ARMATURE"):
            obj.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=output, export_format="GLB", use_selection=True,
                               export_skins=True, export_animations=True)
    print(json.dumps({"ok": True, "rig": rig.name, "bones": len(rig.data.bones),
                      "boundMeshes": len(static_meshes), "output": output}))

if __name__ == "__main__":
    main()
