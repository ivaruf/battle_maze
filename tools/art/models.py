"""
models.py: the things on the buttons, modelled and lit in Blender, before anybody paints over them (paint.py does that).

  /Applications/Blender.app/Contents/MacOS/Blender -b --python tools/art/models.py -- <outdir> [name ...]

Each comes out twice: <name>.png in light and <name>-n.png with its surface directions, from which the ink lines are drawn. One light for
all, from the upper left as in the game, and a cold edge from behind so that a dark thing stands out from a dark ground.
"""
import bpy, math, sys, random
from mathutils import Vector, noise
OUT, *ONLY = sys.argv[sys.argv.index("--") + 1:]
SIZE = 640

# ---------- materials ----------
def mat(name, base, metal=0.0, rough=0.5, bump=0.25, scale=6.0, worn=None, amount=0.5, glow=None, power=0.0, glass=0.0, stretch=(1, 1, 1), cracks=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == "BSDF_PRINCIPLED")
    b.inputs["Metallic"].default_value = metal; b.inputs["Transmission Weight"].default_value = glass
    co, mp = N.new("ShaderNodeTexCoord"), N.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch; L.new(co.outputs["Object"], mp.inputs["Vector"])
    n = N.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 9; n.inputs["Roughness"].default_value = 0.65; L.new(mp.outputs["Vector"], n.inputs["Vector"])
    big = N.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = scale * 0.3; big.inputs["Detail"].default_value = 5; L.new(mp.outputs["Vector"], big.inputs["Vector"])
    ramp = N.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[1].position = 0.32, 0.72; dark = worn or tuple(c * 0.45 for c in base); e[0].color, e[1].color = (*dark, 1), (*base, 1); L.new(big.outputs["Fac"] if "Fac" in big.outputs else big.outputs[0], ramp.inputs["Fac"]); L.new(ramp.outputs["Color"], b.inputs["Base Color"])
    r = N.new("ShaderNodeMapRange"); r.inputs["To Min"].default_value = max(0.05, rough - 0.18); r.inputs["To Max"].default_value = min(1, rough + 0.22); L.new(n.outputs[0], r.inputs["Value"]); L.new(r.outputs[0], b.inputs["Roughness"])
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.06; L.new(n.outputs[0], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"])
    if glow:
        b.inputs["Emission Color"].default_value = (*glow, 1); b.inputs["Emission Strength"].default_value = power
        if cracks:
            v = N.new("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; v.inputs["Scale"].default_value = cracks; add = N.new("ShaderNodeVectorMath"); add.operation = "MULTIPLY_ADD"; add.inputs[1].default_value = (0.35,) * 3; L.new(n.outputs[1], add.inputs[0]); L.new(co.outputs["Object"], add.inputs[2]); L.new(add.outputs[0], v.inputs["Vector"])
            q = N.new("ShaderNodeMapRange"); q.inputs["From Max"].default_value = 0.055; q.inputs["To Min"].default_value = power; q.inputs["To Max"].default_value = 0; L.new(v.outputs["Distance"], q.inputs["Value"]); L.new(q.outputs[0], b.inputs["Emission Strength"])
    return m
def palette():
    return dict(
        steel=mat("steel", (0.86, 0.89, 0.93), 1, 0.30, 0.12, 9, (0.46, 0.50, 0.56), stretch=(5, 5, 0.6)), iron=mat("iron", (0.20, 0.21, 0.23), 1, 0.48, 0.55, 5, (0.10, 0.075, 0.06)),
        brass=mat("brass", (0.72, 0.44, 0.13), 1, 0.33, 0.28, 6, (0.30, 0.16, 0.05)), leather=mat("leather", (0.20, 0.085, 0.045), 0, 0.6, 0.5, 14, (0.07, 0.03, 0.02)),
        wood=mat("wood", (0.30, 0.155, 0.07), 0, 0.62, 0.6, 7, (0.10, 0.048, 0.022), stretch=(6, 6, 0.7)), plank=mat("plank", (0.27, 0.14, 0.065), 0, 0.6, 0.75, 5, (0.075, 0.036, 0.018), stretch=(0.55, 5, 5)), teal=mat("teal", (0.03, 0.24, 0.30), 0.15, 0.42, 0.3, 7, (0.015, 0.09, 0.13)), red=mat("red", (0.42, 0.045, 0.025), 0.1, 0.45, 0.3, 7, (0.14, 0.015, 0.012)),
        stone=mat("stone", (0.30, 0.25, 0.20), 0, 0.85, 0.9, 4, (0.12, 0.10, 0.09)), ashlar=mat("ashlar", (0.66, 0.62, 0.55), 0, 0.8, 0.5, 4, (0.36, 0.33, 0.29)), cloth=mat("cloth", (0.17, 0.08, 0.34), 0, 0.85, 0.35, 16, (0.05, 0.022, 0.12)), black=mat("black", (0.004, 0.003, 0.008), 0, 1, 0),
        crystal=mat("crystal", (0.02, 0.42, 0.66), 0.1, 0.12, 0.12, 3, (0.003, 0.07, 0.22), glow=(0.0, 0.30, 0.62), power=0.35), ice=mat("ice", (0.40, 0.72, 0.92), 0.05, 0.16, 0.5, 3, (0.012, 0.10, 0.32), glow=(0.0, 0.12, 0.35), power=0.2, glass=0.2),
        lava=mat("lava", (0.075, 0.05, 0.045), 0, 0.8, 1, 3.2, (0.03, 0.02, 0.02), glow=(1, 0.16, 0.01), power=5, cracks=1.7), eyes=mat("eyes", (0.8, 0.6, 1), 0, 0.5, 0, glow=(0.72, 0.42, 1), power=9), ember=mat("glow", (1, 0.4, 0.1), 0, 1, 0, glow=(1, 0.16, 0.01), power=2.2))

# ---------- shapes ----------
def obj(name, V, F, m, bevel=0.0, smooth=False, sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); o.select_set(False)
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 3; b.limit_method = "ANGLE"; b.angle_limit = 0.6
    if sub: s = o.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = sub
    if smooth: [setattr(p, "use_smooth", True) for p in me.polygons]
    return o
def loft(name, rings, m, caps=True, **k):
    n = len(rings[0]); V = [p for r in rings for p in r]; F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rings) - 1) for j in range(n)]
    if caps: F += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return obj(name, V, F, m, **k)
def lathe(name, P, m, n=40, fold=None, **k):
    f = fold or (lambda a, z: 1); return loft(name, [[(math.sin(a) * r * f(a, z), math.cos(a) * r * f(a, z), z) for a in (i / n * math.tau for i in range(n))] for r, z in P], m, smooth=k.pop("smooth", True), **k)
def tube(name, P, r, m, closed=False, taper=None):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 5; c.use_fill_caps = True; s = c.splines.new("POLY"); s.points.add(len(P) - 1)
    for i, p in enumerate(P): s.points[i].co = (*p, 1); s.points[i].radius = taper(i / (len(P) - 1)) if taper else 1
    s.use_cyclic_u = closed; s.use_smooth = True; o = bpy.data.objects.new(name, c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def box(name, x, y, z, w, d, h, m, bevel=0.03): w, d, h = w / 2, d / 2, h / 2; return obj(name, [(x + a * w, y + b * d, z + c * h) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m, bevel=bevel)
def ball(x, y, z, r, m, sx=1, sy=1, sz=1): bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=r, location=(x, y, z)); o = bpy.context.object; o.scale = (sx, sy, sz); o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o
def group(objs, loc=(0, 0, 0), rot=(0, 0, 0), s=1.0):
    e = bpy.data.objects.new("g", None); bpy.context.collection.objects.link(e)
    for o in objs: o.parent = e
    e.location, e.rotation_euler, e.scale = loc, rot, (s, s, s); return e

# ---------- things ----------
def sword(M, long=3.0):
    def sec(z, w, t): return [(-w, 0, z), (-0.5 * w, -t, z), (-0.16 * w, -0.45 * t, z), (0.16 * w, -0.45 * t, z), (0.42 * w, -t, z), (w, 0, z), (0.42 * w, t, z), (-0.42 * w, t, z)]
    blade = loft("blade", [sec(0, 0.275, 0.085), sec(long * 0.5, 0.245, 0.075), sec(long * 0.80, 0.215, 0.062), sec(long * 0.92, 0.14, 0.045), sec(long, 0.008, 0.006)], M["steel"])
    P = [(x, 0, -0.10 + 0.13 * (x / 0.75) ** 2) for x in [i / 12 * 1.5 - 0.75 for i in range(13)]]; guard = tube("guard", P, 0.095, M["brass"], taper=lambda t: 0.85 + 0.55 * abs(2 * t - 1) ** 3); ends = [ball(s * 0.77, 0, 0.035, 0.145, M["brass"]) for s in (-1, 1)]
    grip = lathe("grip", [(0.105, -0.95), (0.125, -0.6), (0.115, -0.15)], M["leather"], 24); wrap = tube("wrap", [(math.sin(i * 0.55) * 0.125, math.cos(i * 0.55) * 0.125, -0.92 + i * 0.0125) for i in range(60)], 0.026, M["leather"])
    pommel = lathe("pommel", [(0.05, -1.32), (0.15, -1.28), (0.215, -1.15), (0.18, -1.02), (0.11, -0.95)], M["brass"], 28); return [blade, guard, *ends, grip, wrap, pommel, box("collar", 0, 0, 0.0, 0.36, 0.2, 0.2, M["brass"])]
def shield(M, face="teal", sign=True):
    half = lambda v: 1.0 if v < 0.32 else (1 - ((v - 0.32) / 0.68) ** 2.1) ** 0.78; nu, nv = 24, 30; at = lambda u, v, d=0: (u * half(v) * 1.02, 0.36 * u * u * half(v) - 0.10 * math.sin(v * 3) - d, 1.15 - 2.45 * v + (0.07 * (1 - u * u) if v == 0 else 0))
    V = [at(i / nu * 2 - 1, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; F = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    o = obj("face", V, F, M[face], smooth=True); q = o.modifiers.new("s", "SOLIDIFY"); q.thickness = 0.09
    edge = [at(i / 20 * 2 - 1, 0, 0.03) for i in range(21)] + [at(1, j / 40, 0.03) for j in range(1, 41)] + [at(-1, j / 40, 0.03) for j in range(39, 0, -1)]; rim = tube("rim", edge, 0.085, M["steel"], closed=True); parts = [o, rim]
    parts += [ball(*at(s * 0.985, v, 0.10), 0.05, M["brass"]) for s in (-1, 1) for v in (0.06, 0.25, 0.44, 0.62)] + [ball(*at(u, 0.0, 0.10), 0.05, M["brass"]) for u in (-0.5, 0, 0.5)]
    if sign: parts += [tube("band", [at(0, j / 20, 0.05) for j in range(1, 20)], 0.05, M["brass"]), tube("bar", [at(i / 12 * 1.9 - 0.95, 0.34, 0.05) for i in range(13)], 0.05, M["brass"]), lathe("boss", [(0.36, 0), (0.34, 0.06), (0.22, 0.09), (0.20, 0.2), (0.1, 0.29), (0.01, 0.31)], M["steel"])]; b = parts[-1]; b.rotation_euler = (math.pi / 2, 0, 0); b.location = at(0, 0.34, 0.03)
    return parts
def staff(M, long=3.2):
    shaft = lathe("shaft", [(0.10, -long), (0.12, -1.6), (0.105, -0.55)], M["wood"], 20, fold=lambda a, z: 1 + 0.07 * math.sin(3 * a + z * 5)); parts = [shaft, lathe("cup", [(0.13, -0.78), (0.20, -0.72), (0.15, -0.6), (0.24, -0.44), (0.30, -0.38), (0.12, -0.34)], M["brass"], 28), lathe("band", [(0.14, -1.5), (0.17, -1.45), (0.17, -1.3), (0.14, -1.25)], M["brass"], 24)]
    for i in range(4): # claws of brass round the stone
        a = i * math.pi / 2 + 0.5; parts.append(tube("claw", [(math.sin(a + 0.3 * t) * r, math.cos(a + 0.3 * t) * r, z) for t, r, z in [(q / 12, 0.2 + 0.42 * math.sin(q / 12 * 2.55) ** 0.9, -0.45 + 1.35 * q / 12) for q in range(13)]], 0.075, M["brass"], taper=lambda t: 1.15 - t * 0.95))
    k = 7; R = lambda r, z, t=0: [(math.sin(i / k * math.tau + t) * r, math.cos(i / k * math.tau + t) * r, z) for i in range(k)]; parts.append(loft("stone", [R(0.02, -0.33), R(0.31, 0.1), R(0.33, 0.42, 0.1), R(0.015, 1.12, 0.1)], M["crystal"], bevel=0.012)); return parts
def figure(M):
    f = lambda a, z: 1 + (0.13 * math.sin(a * 7 + z) + 0.06 * math.sin(a * 13 + 1)) * max(0, min(1, (0.55 - z) * 0.7)); body = lathe("cloak", [(1.0, -1.9), (0.86, -1.3), (0.66, -0.5), (0.66, 0.1), (0.66, 0.35), (0.52, 0.58), (0.36, 0.72)], M["cloth"], 90, fold=f)
    hood = loft("hood", [[(math.sin(a) * r, math.cos(a) * r * 1.15 + y, z + (0.12 * math.cos(a)))for a in (i / 40 * math.tau for i in range(40))] for r, y, z in [(0.50, -0.02, 0.50), (0.49, -0.04, 0.80), (0.46, -0.04, 1.12), (0.34, 0.03, 1.38), (0.14, 0.16, 1.54), (0.01, 0.24, 1.58)]], M["cloth"], smooth=True)
    return [body, hood, ball(0, -0.37, 0.93, 0.38, M["black"], 0.92, 0.52, 1.22), tube("lip", [(math.sin(a) * 0.36, -0.50 + 0.16 * abs(math.sin(a)) - 0.10 * math.cos(a), 0.96 + math.cos(a) * (0.46 if math.cos(a) > 0 else 0.47)) for a in (i / 32 * math.tau for i in range(32))], 0.065, M["cloth"], closed=True), tube("clasp", [(x / 10, -0.50 + 0.5 * (x / 10) ** 2, 0.42 + 0.3 * (x / 10) ** 2) for x in range(-5, 6)], 0.035, M["brass"]), ball(0, -0.56, 0.42, 0.10, M["brass"], 1, 0.6, 1)] + [ball(s * 0.125, -0.56, 1.0, 0.052, M["eyes"], 1.5, 0.5, 0.55) for s in (-1, 1)]
def rock(M, r=1.0, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=6, radius=r); o = bpy.context.object
    for v in o.data.vertices: p = v.co.normalized(); q = Vector((seed * 7.1, 3, 1)); c = noise.cell(p * 2.3 + q) * 0.10; v.co = p * r * (1 + 0.26 * noise.noise(p * 1.5 + q) + 0.12 * noise.noise(p * 3.7 + q) + 0.05 * noise.noise(p * 9 + q) + c * 0.4)
    o.data.materials.append(M["lava"]); return [o]
def ice(M):
    rnd, parts = random.Random(5), []
    for i, (lean, turn, size, long) in enumerate([(0.0, 0, 0.36, 2.9), (0.42, 1.55, 0.29, 2.2), (0.42, -1.5, 0.28, 2.3), (0.8, 1.7, 0.22, 1.7), (0.85, -1.75, 0.23, 1.75), (0.35, 0.2, 0.24, 1.35), (0.7, 0.75, 0.18, 1.15), (0.7, -0.8, 0.19, 1.2), (1.15, 1.5, 0.15, 1.2), (1.2, -1.5, 0.15, 1.15)]):
        k = 6; R = lambda r, z, j=0: [(math.sin(a / k * math.tau + i) * r * (1 + 0.16 * ((a * 7 + i) % 3 - 1)) + j, math.cos(a / k * math.tau + i) * r, z) for a in range(k)]
        o = loft("spike", [R(size * 0.72, 0), R(size, long * 0.55), R(size * 0.86, long * 0.72), R(0.012, long, size * 0.25)], M["ice"], bevel=0.015); d = Vector((math.sin(turn) * math.sin(lean), -math.cos(turn) * math.sin(lean) * 0.8, math.cos(lean))); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d); parts.append(o)
    return parts
def slabs(M):
    rnd, parts = random.Random(3), []
    for ring, (r, n, up) in enumerate([(0.55, 6, 0.95), (1.15, 10, 0.55), (1.85, 14, 0.22)]):
        for i in range(n): a = i / n * math.tau + rnd.random() * 0.25 + ring; w = r * math.tau / n * (0.80 + rnd.random() * 0.16); o = box("slab", 0, 0, 0, w, 0.52 + rnd.random() * 0.1, 0.26, M["stone"], bevel=0.05); o.location = (math.sin(a) * r, math.cos(a) * r, up * 0.22 - 0.12 + rnd.random() * 0.09); o.rotation_euler = Vector((0, 0, 1)).rotation_difference(Vector((math.sin(a) * -up * 0.7, math.cos(a) * -up * 0.7, 1))).to_euler(); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((-math.sin(a) * up * 0.7, -math.cos(a) * up * 0.7, 1)).normalized()) @ __import__("mathutils").Quaternion((0, 0, 1), -a); parts.append(o)
    parts.append(lathe("heat", [(0.01, -0.05), (2.3, -0.06)], M["ember"], 40, caps=False)); return parts
def axe(M): # a bearded two-hander: the edge runs from a horn above to a beard below
    edge = lambda v: (1.32 - 0.30 * v * v + 0.10 * v, 1.22 * v - 0.10); root = lambda v: (0.13, 0.34 * v); nu, nv = 14, 28; V = []
    for side in (-1, 1):
        for j in range(nv + 1):
            for i in range(nu + 1): v, u = j / nv * 2 - 1, i / nu; (ex, ez), (rx, rz) = edge(v), root(v); V.append((rx + (ex - rx) * u, side * (0.15 * (1 - u) ** 0.8 * (1 if u < 0.8 else 0.75) + 0.004), rz + (ez - rz) * u ** 1.75))
    k, F = (nv + 1) * (nu + 1), []
    for j in range(nv):
        for i in range(nu): q = [j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i]; F += [tuple(q), tuple(k + p for p in q[::-1])]
    for j in range(nv): a, b = j * (nu + 1) + nu, (j + 1) * (nu + 1) + nu; F.append((a, k + a, k + b, b))
    for j in (0, nv): F += [(j * (nu + 1) + i, j * (nu + 1) + i + 1, k + j * (nu + 1) + i + 1, k + j * (nu + 1) + i) for i in range(nu)]
    head = obj("head", V, F, M["steel"]); cut = tube("cut", [(edge(v)[0] * 0.80 + 0.02, -0.075, edge(v)[1] * 0.70 - 0.02) for v in (i / 16 * 1.7 - 0.85 for i in range(17))], 0.022, M["brass"])
    spike = loft("spike", [[(-0.10, y * 0.13, z * 0.22) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(-0.42, y * 0.08, z * 0.13 - 0.02) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(-0.86, y * 0.006, z * 0.006 - 0.12) for y, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], M["steel"], bevel=0.01)
    shaft = lathe("shaft", [(0.10, -3.0), (0.125, -2.9), (0.115, -1.2), (0.12, 0.5)], M["wood"], 24, fold=lambda a, z: 1 + 0.10 * abs(math.cos(a))); wrap = tube("wrap", [(math.sin(i * 0.5) * 0.135, math.cos(i * 0.5) * 0.135, -2.75 + i * 0.0115) for i in range(100)], 0.03, M["leather"])
    return [head, cut, spike, shaft, wrap, box("socket", 0, 0, 0, 0.36, 0.36, 0.78, M["iron"], bevel=0.06), lathe("cap", [(0.15, 0.42), (0.17, 0.52), (0.10, 0.64), (0.01, 0.70)], M["brass"], 24), *[ball(0, -0.19, z, 0.05, M["brass"]) for z in (-0.24, 0.24)]]
def mace(M): # seven flanges round an iron heart
    P = [(0.10, -0.62), (0.40, -0.40), (0.72, -0.02), (0.60, 0.18), (0.40, 0.46), (0.10, 0.60)]; parts = []
    for i in range(7):
        a = i / 7 * math.tau + 0.25; s, c = math.sin(a), math.cos(a); at = lambda r, z, d: (s * r + c * d, c * r - s * d, z); n = len(P)
        parts.append(obj("flange", [at(r, z, d * (0.085 if r < 0.5 else 0.05)) for d in (-1, 1) for r, z in P], [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)], M["steel"], bevel=0.022))
    return parts + [lathe("heart", [(0.13, -0.72), (0.27, -0.60), (0.30, 0), (0.24, 0.52), (0.13, 0.66)], M["iron"], 32), lathe("tip", [(0.15, 0.62), (0.20, 0.70), (0.11, 0.84), (0.01, 1.02)], M["brass"], 28), lathe("shaft", [(0.105, -3.0), (0.12, -1.8), (0.105, -0.7)], M["iron"], 20), lathe("collar", [(0.13, -0.92), (0.20, -0.86), (0.20, -0.76), (0.13, -0.70)], M["brass"], 28),
        lathe("grip", [(0.135, -2.9), (0.15, -2.4), (0.135, -1.8)], M["leather"], 24), tube("wrap", [(math.sin(i * 0.5) * 0.15, math.cos(i * 0.5) * 0.15, -2.85 + i * 0.0105) for i in range(100)], 0.03, M["leather"]), lathe("stop", [(0.14, -1.80), (0.21, -1.74), (0.14, -1.66)], M["brass"], 28), ball(0, 0, -3.02, 0.19, M["brass"])]
def crook(M, what): # the other two staffs: the same shaft, with something else held at the top
    parts = [o for o in staff(M) if not o.name.startswith(("stone", "claw"))]; bpy.data.objects.remove(bpy.data.objects["stone"]); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith("claw")]
    if what == "ember": # an iron fire basket
        parts += [tube("bar", [(math.sin(a) * r, math.cos(a) * r, z) for r, z in ((0.16, -0.42), (0.44, -0.20), (0.55, 0.12), (0.50, 0.42), (0.60, 0.62))], 0.055, M["iron"]) for a in (i / 7 * math.tau + 0.2 for i in range(7))] + [tube("hoop", [(math.sin(i / 40 * math.tau) * r, math.cos(i / 40 * math.tau) * r, z) for i in range(40)], 0.05, M["iron"], closed=True) for r, z in ((0.55, 0.10), (0.51, 0.40))]
        coal = rock(M, 0.42, 4)[0]; coal.location = (0, 0, 0.12); parts.append(coal)
    else:
        for i, (lean, turn, size, long) in enumerate([(0, 0, 0.27, 1.75), (0.5, 1.5, 0.18, 1.15), (0.5, -1.5, 0.18, 1.2), (0.45, 0.1, 0.17, 0.95), (0.95, 1.6, 0.13, 0.85), (0.95, -1.6, 0.13, 0.8)]):
            R = lambda r, z, j=0: [(math.sin(a / 6 * math.tau + i) * r + j, math.cos(a / 6 * math.tau + i) * r, z) for a in range(6)]; o = loft("spike", [R(size * 0.6, 0), R(size, long * 0.45), R(size * 0.8, long * 0.7), R(0.01, long, size * 0.2)], M["ice"], bevel=0.012); o.location = (0, 0, -0.45); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((math.sin(turn) * math.sin(lean), -math.cos(turn) * math.sin(lean) * 0.8, math.cos(lean)))); parts.append(o)
    return parts
def tower(M): # stones laid in courses, and a crown of teeth: this one does not move
    rnd, parts = random.Random(8), [lathe("core", [(0.80, -1.5), (0.70, 0.8), (0.95, 0.85), (0.95, 1.1)], M["black"], 40)]
    def stone(a, r, z, w, d, h): o = box("block", 0, 0, 0, w, d, h, M["ashlar"], bevel=0.06); o.location = (math.sin(a) * r, -math.cos(a) * r, z); o.rotation_euler = (rnd.random() * 0.05, 0, a); parts.append(o)
    for j in range(5):
        for i in range(8): r = 0.90 + (0.12 if j == 0 else 0); stone((i + 0.5 * (j % 2)) / 8 * math.tau, r + rnd.random() * 0.03, -1.30 + j * 0.44, r * math.tau / 8 * 0.97, 0.34, 0.425)
    for i in range(10): stone(i / 10 * math.tau, 1.12, 0.90, 1.12 * math.tau / 10 * 0.98, 0.36, 0.36)
    for i in range(6): stone(i / 6 * math.tau, 1.12, 1.32, 0.66, 0.34, 0.48)
    return parts
def spires(M): # the ground coming up through its own floor
    rnd, parts = random.Random(11), []
    for i, (x, y, lean, size, long) in enumerate([(0.05, 0.1, 0.06, 0.62, 2.75), (-0.80, 0.0, -0.30, 0.46, 1.95), (0.85, 0.0, 0.34, 0.48, 1.85), (-0.38, -0.55, -0.16, 0.34, 1.25), (0.42, -0.6, 0.20, 0.36, 1.15), (-1.35, -0.1, -0.62, 0.30, 1.2), (1.40, -0.1, 0.65, 0.30, 1.1)]):
        R = lambda r, z, j=0: [(math.sin(a / 6 * math.tau + i) * r * (0.80 + 0.45 * rnd.random()) + j, math.cos(a / 6 * math.tau + i) * r * (0.8 + 0.4 * rnd.random()), z * (0.94 + 0.12 * rnd.random())) for a in range(6)]; o = loft("spire", [R(size, -0.3), R(size * 0.85, long * 0.3), R(size * 0.52, long * 0.66, 0.05), R(0.02, long, -0.05)], M["ashlar"], bevel=0.03); o.location = (x, y, 0); o.rotation_euler = (0, lean, 0); parts.append(o)
    return parts
def star(M): # the seal over an attack not chosen yet
    V, F = [(0, -0.42, 0)], []
    for i in range(16): a = i / 16 * math.tau; r = (1.75 if i % 4 == 0 else 1.20) if i % 2 == 0 else 0.62; V.append((math.sin(a) * r, 0, math.cos(a) * r))
    F = [(0, i + 1, (i + 1) % 16 + 1) for i in range(16)]; return [obj("star", V, F, M["brass"]), tube("hoop", [(math.sin(i / 60 * math.tau) * 0.82, -0.02, math.cos(i / 60 * math.tau) * 0.82) for i in range(60)], 0.05, M["iron"], closed=True), ball(0, -0.40, 0, 0.17, M["steel"])]
def maze(M): # the labyrinth of the opening and the icon: one band of gold, wound inwards (js/intro.js walks the same path; 16 of its units fill the picture)
    P = [(-6, 7), (-6, -6), (6, -6), (6, 6), (-4, 6), (-4, -4), (4, -4), (4, 4), (-2, 4), (-2, -2), (2, -2), (2, 2), (0, 2), (0, 0)]; n = len(P); u = 0.25
    way = [(math.copysign(1, b[0] - a[0]) if b[0] != a[0] else 0, math.copysign(1, b[1] - a[1]) if b[1] != a[1] else 0) for a, b in zip(P, P[1:])]
    def side(i, k): # the point k to the side of a corner, cut to a mitre; the ends are square
        if i in (0, n - 1): d = way[0] if i == 0 else way[-1]; e = -0.46 if i == 0 else 0.46; return (P[i][0] + d[0] * e - d[1] * k, P[i][1] + d[1] * e + d[0] * k)
        a, b = way[i - 1], way[i]; return (P[i][0] - (a[1] + b[1]) * k, P[i][1] + (a[0] + b[0]) * k)
    band = loft("band", [[(x * u, -h, -y * u) for k, h in ((-0.46, 0), (-0.46, 0.06), (-0.20, 0.17), (0.20, 0.17), (0.46, 0.06), (0.46, 0)) for x, y in [side(i, k)]] for i in range(n)], M["brass"], bevel=0.008); return [band]
def ring(M, inner="brass"): # the frame round a button: a hammered band with rivets
    parts = [lathe("band", [(1.0, -0.10), (1.03, 0.05), (1.10, 0.13), (1.21, 0.13), (1.28, 0.05), (1.30, -0.10), (1.0, -0.10)], M["iron"], 120, caps=False, fold=lambda a, z: 1 + 0.006 * math.sin(a * 23) + 0.005 * math.sin(a * 41 + 1)), tube("lip", [(math.sin(i / 90 * math.tau) * 1.005, math.cos(i / 90 * math.tau) * 1.005, 0.08) for i in range(90)], 0.042, M[inner], closed=True)]
    parts += [ball(math.sin(a) * 1.155, math.cos(a) * 1.155, 0.12, 0.058, M[inner], 1, 1, 0.8) for a in (i / 8 * math.tau + math.tau / 16 for i in range(8))]; return parts
def board(M, w, h, body, rows, strap=0.17, corner=0.62): # a slab in an iron frame, seen flat: menus
    parts = [box("plank", 0, 0, (i + 0.5) / rows * h - h / 2, w - 0.1, 0.2, h / rows - 0.035, M[body], bevel=0.035) for i in range(rows)]
    for s in (-1, 1): parts += [box("rail", 0, -0.1, s * (h / 2 - strap / 2), w, 0.16, strap, M["iron"], bevel=0.045), box("stile", s * (w / 2 - strap / 2), -0.1, 0, strap, 0.16, h, M["iron"], bevel=0.045)]
    for sx in (-1, 1):
        for sz in (-1, 1):
            c = corner; x, z = sx * w / 2, sz * h / 2; V = [(x, z), (x - sx * c, z), (x - sx * c * 0.86, z - sz * c * 0.34), (x - sx * c * 0.42, z - sz * c * 0.42), (x - sx * c * 0.34, z - sz * c * 0.86), (x, z - sz * c)]
            parts.append(obj("corner", [(a, y, b) for y in (-0.25, -0.12) for a, b in V], [tuple(range(6)), tuple(range(6, 12))[::-1]] + [(i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i) for i in range(6)], M["brass"], bevel=0.02)); parts += [ball(x - sx * c * a, -0.26, z - sz * c * b, 0.055 * min(1, c / 0.5), M["iron"]) for a, b in ((0.2, 0.2), (0.74, 0.16), (0.16, 0.74))]
    return parts

UP = (0.0, 0.0, 0.0)
def scene(name, M):
    r = math.radians
    if name == "sword": group(sword(M), (-0.78, 0, -0.78), (0, r(44), r(-24)), 1.12)
    if name == "shield": group(shield(M), (0, 0, 0.08), (r(-6), 0, r(20)), 1.28)
    if name == "charge": group(shield(M, "red"), (0.42, -0.3, 0.02), (r(-10), r(13), r(50)), 1.22)
    if name == "whirl": group(sword(M, 2.6), (-0.55, 0, -0.50), (r(8), r(47), r(-26)), 1.06)
    if name == "leap": group(sword(M, 2.5), (0, 0, 0.92), (r(180), 0, r(180)), 0.98); group(slabs(M), (0, 0, -1.42), (r(26), 0, 0), 0.98)
    if name == "staff": group(staff(M), (0.30, 0, 0.22), (r(6), r(26), 0), 1.18)
    if name == "axe": group(axe(M), (0.16, 0, 0.60), (r(4), r(30), r(-10)), 1.12)
    if name == "mace": group(mace(M), (0.50, 0, 0.72), (r(8), r(36), 0), 1.18)
    if name in ("ember", "ice"): group(crook(M, name), (0.26, 0, 0.12 if name == "ember" else 0.06), (r(6), r(26), 0), 1.18)
    if name == "brace": group(tower(M), (0, 0, 0.10), (r(12), 0, r(-8)), 0.98)
    if name == "quake": group(slabs(M), (0, 0, -1.30), (r(24), 0, 0), 0.92); group(spires(M), (0, 0, -1.30), (r(4), 0, 0), 0.98)
    if name == "none": group(star(M), (0, 0, 0), (0, 0, 0), 0.88)
    if name == "fan":
        for i in range(5): a = (i - 2) * 0.60; group(rock(M, 0.29 if i != 2 else 0.36, i + 5), (math.sin(a) * 1.62, 0, -1.25 + math.cos(a) * 2.15), (i, 0.3, 0))
    if name == "blink": group(figure(M), (0.38, 0, -0.78), (r(4), r(7), r(-22)), 1.42)
    if name == "cancel": group([box("bar", 0, 0, 0, 0.52, 0.34, 3.1, M["steel"], bevel=0.09), box("bar2", 0, -0.02, 0, 3.1, 0.34, 0.52, M["steel"], bevel=0.09), lathe("nail", [(0.30, 0), (0.28, 0.08), (0.12, 0.2), (0.01, 0.22)], M["iron"])], (0, 0, 0), (0, r(45), 0), 0.95); n = bpy.data.objects["nail"]; n.rotation_euler = (math.pi / 2, 0, 0); n.location = (0, -0.17, 0)
    if name == "frost": group(ice(M), (0, 0, -1.5), (r(-4), 0, 0), 1.08)
    if name == "storm": group(rock(M, 0.98), (-0.42, 0, -0.48), (0.4, 0.2, 0), 1)
    if name == "meteor":
        for p, s, k in (((-0.55, -0.6, -0.72), 0.62, 1), ((0.85, 0, 0.35), 0.43, 2), ((-0.95, 0.4, 0.78), 0.33, 3)): group(rock(M, s, k), p, (k, 0.3, 0))
    if name == "crossed": group([*staff(M, 2.75), lathe("foot", [(0.02, -2.95), (0.13, -2.84), (0.18, -2.66), (0.14, -2.52)], M["brass"], 24)], (-0.75, 0, 0.78), (0, r(-44), 0), 1.16) # the whole staff, leaning the other way: it goes under the sword on the emblem
    if name == "maze": maze(M)
    if name in ("ring", "coin"): group(ring(M, "brass"), (0, 0, 0), (r(90), 0, 0), 1.52)
    if name == "panel": board(M, 4, 4, "plank", 7)
    if name == "plate": board(M, 4, 1.0, "plank", 1, 0.10, 0.34)
    if name == "gold": board(M, 4, 1.0, "red", 1, 0.10, 0.34)

def light(name, loc, energy, size, color, S):
    l = bpy.data.lights.new(name, "AREA"); l.energy, l.size, l.color = energy, size, color; o = bpy.data.objects.new(name, l); o.location = loc; o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)
def shoot(name):
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; M = palette(); flat = name in ("panel", "plate", "gold"); scene(name, M); [m.update_tag() for m in M.values()]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, -9, 0); cam.rotation_euler = (math.pi / 2, 0, 0)
    if flat or name in ("ring", "maze"): cam.data.type = "ORTHO"; cam.data.ortho_scale = 4.0
    else: cam.data.lens = 80
    light("key", (-4, -5, 5), 720, 2.2, (1, 0.90, 0.76), S); light("fill", (4, -6, -1), 90, 5, (0.65, 0.78, 1), S)
    if not flat: light("edge", (4, 3.5, 2.5), 900, 2, (0.55, 0.75, 1), S); light("under", (-3, 3, -3.5), 260, 2, (1, 0.6, 0.35), S)
    w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; N, L = w.node_tree.nodes, w.node_tree.links; g, co, sp, ra = N.new("ShaderNodeBackground"), N.new("ShaderNodeTexCoord"), N.new("ShaderNodeSeparateXYZ"), N.new("ShaderNodeValToRGB") # a sky and a floor for the steel to mirror
    L.new(co.outputs["Generated"], sp.inputs[0]); L.new(sp.outputs["Z"], ra.inputs[0]); L.new(ra.outputs[0], g.inputs[0]); e = ra.color_ramp.elements; e[0].color = (0.05, 0.035, 0.025, 1); e[1].color = (0.75, 0.86, 1, 1); x = e.new(0.12); x.color = (0.10, 0.10, 0.12, 1); g.inputs[1].default_value = 0.55; out = next((n for n in N if n.type == "OUTPUT_WORLD"), None) or N.new("ShaderNodeOutputWorld"); L.new(g.outputs[0], out.inputs[0])
    S.render.engine = "CYCLES"; S.cycles.samples = 96; S.cycles.use_denoising = True; S.render.film_transparent = True; S.render.resolution_x, S.render.resolution_y = (1024, 1024) if name == "maze" else (SIZE, SIZE) if name not in ("plate", "gold") else (SIZE, SIZE // 4); S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"; S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Punchy"
    try: p = bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type = "METAL"; p.get_devices(); [setattr(d, "use", True) for d in p.devices]; S.cycles.device = "GPU"
    except Exception as e: print("CPU", e)
    S.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
    n = bpy.data.materials.new("normals"); n.use_nodes = True; T, K = n.node_tree.nodes, n.node_tree.links; T.clear(); geo, mul, em, o = T.new("ShaderNodeNewGeometry"), T.new("ShaderNodeVectorMath"), T.new("ShaderNodeEmission"), T.new("ShaderNodeOutputMaterial"); mul.operation = "MULTIPLY_ADD"; mul.inputs[1].default_value = mul.inputs[2].default_value = (0.5,) * 3; K.new(geo.outputs["Normal"], mul.inputs[0]); K.new(mul.outputs[0], em.inputs[0]); K.new(em.outputs[0], o.inputs[0])
    S.view_layers[0].material_override = n; S.cycles.samples = 16; S.cycles.use_denoising = False; S.view_settings.look = "None"; S.view_settings.view_transform = "Raw"; S.render.filepath = f"{OUT}/{name}-n.png"; bpy.ops.render.render(write_still=True)
for name in ONLY or ["sword", "shield", "charge", "whirl", "leap", "staff", "blink", "frost", "storm", "meteor", "axe", "mace", "ember", "ice", "brace", "quake", "fan", "none", "cancel", "crossed", "maze", "ring", "panel", "plate", "gold"]: shoot(name)
