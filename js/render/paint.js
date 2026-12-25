/*
 * paint.js — the shaders. One sun, low in the north-west, so shadows fall towards the player and the caps catch the
 * light; one cool sky for everything it misses. No light objects, no shadow maps: the sun's work on the floor is baked
 * once by arena.js, and knights carry a contact shadow each.
 */
export const SUN = [-0.5, 0.74, 0.44];
const COMMON = `
  const vec3 SUN = normalize(vec3(${SUN.join(",")}));
  float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  float bayer(vec2 p){ vec2 q = mod(floor(p), 4.); float a = mod(q.x + q.y*2., 4.), b = mod(q.x*3. + q.y, 4.); return (a*4. + b + .5) / 16.; }
  #ifdef FOG
  // what your knight sees (sight.js): 1 in the open, 0 behind stone. past lets a wall's own top count as seen
  uniform sampler2D sight; uniform vec3 hero; uniform float open;
  float reach(float a){ vec4 s = texture2D(sight, vec2(a, .5)); return (s.r*65280. + s.g*255.)/65535.*32.; }
  uniform vec2 half_;
  float inSight(vec3 p, float past){ vec2 v = p.xz - hero.xz; float d = length(v), a = atan(v.x, v.y)/6.28318 + .5, w = 1./720., s = 0.;
    for (int i = -2; i <= 2; i++) s += 1. - smoothstep(0., .25, d - reach(a + float(i)*w*.8) - past);
    vec2 q = abs(p.xz) - half_; float sea = smoothstep(-.2, .1, max(q.x, q.y)); // the rocks outside the walls are nobody's secret
    return mix(1., max(s/5.*(1.-smoothstep(23.,27.,d)), sea*.8), open); }
  vec3 unseen(vec3 c, float v, float keep){ float g = dot(c, vec3(.3,.55,.15)); return mix(mix(vec3(g), c, .45)*vec3(.55,.74,1.)*keep, c, v); }
  #endif
  vec3 lit(vec3 base, vec3 N, vec3 V, float metal){
    float up = N.y*.5+.5, sun = max(dot(N, SUN), 0.), front = max(dot(N, normalize(vec3(.25,.5,-.8))), 0.);
    vec3 light = mix(vec3(.34,.38,.5), vec3(.62,.72,.84), up) + vec3(1.,.86,.62)*sun*.72 + vec3(.3,.26,.24)*front;
    vec3 c = base*light;
    vec3 R = reflect(-V, N); float h = R.y*.5+.5;
    vec3 env = mix(vec3(.2,.27,.36), mix(vec3(.78,.74,.66), vec3(.86,.95,1.), smoothstep(.55,.95,h)), smoothstep(.38,.6,h));
    c = mix(c, base*env*1.55, metal*.6);
    c += vec3(1.,.92,.74)*pow(max(dot(normalize(V+SUN), N), 0.), 38.)*metal*.9;
    return max(mix(vec3(dot(c, vec3(.3,.55,.15))), c, 1.2), 0.); // the colours of a clear day
  }`;
const VERT = `precision highp float;
  attribute vec3 position; attribute vec3 normal; attribute vec4 color; attribute vec2 uv; attribute vec2 uv2;
  #ifdef TINT
  attribute vec4 tint; varying vec4 vTint;
  #endif
  #include<instancesDeclaration>
  uniform mat4 viewProjection; uniform float time;
  varying vec3 vN; varying vec3 vP; varying vec4 vC; varying vec2 vM; varying vec2 vS;
  void main(){
    #include<instancesVertex>
    vec3 q = position;
    vec4 p = finalWorld*vec4(q,1.);
    #ifdef FLAG
    float w = uv2.x; p.z += sin(time*4. + p.x*1.7 + w*4.)*.22*w; p.y += cos(time*3.1 + p.x + w*3.)*.05*w; p.x += sin(time*2.3 + w*5.)*.06*w;
    #endif
    vN = normalize(mat3(finalWorld)*normal); vP = p.xyz; vC = color; vM = uv; vS = uv2;
    #ifdef TINT
    vTint = tint;
    #endif
    gl_Position = viewProjection*p;
  }`;
const FRAG = `precision highp float;
  varying vec3 vN; varying vec3 vP; varying vec4 vC; varying vec2 vM; varying vec2 vS;
  #ifdef TINT
  varying vec4 vTint;
  #endif
  uniform vec3 eye; uniform mat4 viewProjection; uniform vec2 screen;
  ${COMMON}
  #ifndef FOG
  uniform vec3 hero; uniform float open;
  #endif
  void main(){
    vec3 base = vC.rgb, N = normalize(vN), V = normalize(eye - vP); float flash = 0.;
    #ifdef TINT
    if (vTint.a < .99 && bayer(gl_FragCoord.xy) > vTint.a) discard;
    base = mix(base, base*vTint.rgb, vC.a); flash = max(vTint.a - 1., 0.);
    #endif
    #ifdef HOLE
    // stone between the camera and your own knight opens in a soft round window, so you never lose yourself
    vec4 h = viewProjection*vec4(hero + vec3(0.,.9,0.),1.); vec2 d = (gl_FragCoord.xy/screen - (h.xy/h.w*.5+.5))*vec2(screen.x/screen.y,1.);
    if (vP.z < hero.z - .2 && vP.y > .15) { float k = open*(1.-smoothstep(.06,.125,length(d))); if (k*.86 > bayer(gl_FragCoord.xy)) discard; }
    #endif
    if (vM.y > .5 && vM.y < 1.5) { // courses of cut stone
      float row = floor(vS.y/.52), u = vS.x/1.05 + mod(row,2.)*.5; vec2 f = vec2(fract(u)*1.05, fract(vS.y/.52)*.52);
      float e = min(min(f.x, 1.05-f.x), min(f.y, .52-f.y)); base *= .86 + .3*hash(vec2(floor(u),row)); base *= mix(.52, 1., smoothstep(.012,.045,e));
      base += vec3(.05,.09,.1)*smoothstep(.09,.03,abs(e-.06))*max(N.y+.4,0.); base *= .9+.2*noise(vS*6.); base *= .66+.34*smoothstep(0.,1.1,vP.y);
    } else if (vM.y > 2.5) { base *= .6+.9*noise(vS*3.)*noise(vS*9.+4.)+.3*noise(vS*1.1);
    } else if (vM.y > 1.5) { // glazed cap: seams, worn edges, a little crackle
      vec2 g = abs(fract(vS/.75)-.5)*.75; float e = .375-max(g.x,g.y); base *= .92+.16*hash(floor(vS/.75)); base *= mix(.72,1.,smoothstep(.008,.03,e)); base *= .93+.13*noise(vS*5.); base += .06*smoothstep(.62,.8,noise(vS*2.3+7.));
    }
    vec3 c = lit(base, N, V, vM.x);
    c = mix(c, vec3(1.,.97,.86), min(flash,1.)*.75);
    #ifdef FOG
    float top = smoothstep(1.7, 1.95, vP.y); c = unseen(c, inSight(vP + N*.05, mix(.2, 1.75, top)), mix(.26, .42, top));
    #endif
    gl_FragColor = vec4(c,1.);
  }`;
const FLOOR = `precision highp float; varying vec3 vP; uniform vec3 eye; uniform vec2 ring; uniform sampler2D baked; uniform sampler2D sunmap; uniform sampler2D stain;
  ${COMMON}
  void main(){
    vec2 p = vP.xz; float d = length(p); vec3 c;
    if (d < ring.x + .6) { // the arena: slabs laid in rings
      float row = floor(d/1.55), n = floor(6.2831*(row+.5)*1.55/1.9), a = (atan(p.x,p.y)/6.2831+.5)*n + row*.5; vec2 f = vec2(fract(a)*6.2831*d/n, fract(d/1.55)*1.55);
      float e = min(min(f.x, 6.2831*d/n-f.x), min(f.y,1.55-f.y)); c = vec3(.86,.72,.54)*(.9+.17*hash(vec2(floor(a),row))); c *= mix(.76,1.,smoothstep(.01,.05,e));
      float band = smoothstep(9.1,9.16,d)*(1.-smoothstep(11.0,11.06,d)); float key = step(.5, fract((atan(p.x,p.y)/6.2831+.5)*36.)); float in_ = smoothstep(9.35,9.4,d)*(1.-smoothstep(10.75,10.8,d));
      c = mix(c, vec3(.72,.55,.36)*(.93+.14*noise(p*4.)), band*mix(.45,.95,key*in_));
      vec4 s = texture2D(sunmap, p/13.+.5); if (d < 6.4) { c = mix(c, s.rgb, s.a); vec3 V = normalize(eye - vP); c += vec3(1.,.8,.4)*s.a*step(.6,s.r)*(.02+.4*pow(max(dot(normalize(V+SUN),vec3(0.,1.,0.)),0.),30.)); }
    } else { // the lanes: broad sandstone flags, worn pale down the middle
      vec2 q = p/1.5; float row = floor(q.y); q.x += hash(vec2(row,3.))*.6; vec2 g = floor(q), f = fract(q)*1.5; if (hash(g+9.) > .55) { f.x = mod(f.x,.75); float hi = min(f.x,.75-f.x); f.x = hi; } else f.x = min(f.x,1.5-f.x);
      float e = min(f.x, min(f.y,1.5-f.y)); c = vec3(.82,.68,.52)*(.88+.2*hash(g)); c *= mix(.74,1.,smoothstep(.01,.05,e));
    }
    vec2 t = vec2(vP.x/half_.x, vP.z/half_.y)*.5+.5; vec4 dye = texture2D(stain, t); c = mix(c, dye.rgb/max(dye.a,.01)*(.55+.6*dot(c,vec3(.3,.55,.15))), dye.a); // rugs, mosaic, petals: the joints of the stone show through
    c *= .93+.14*noise(p*2.1); c *= .97+.06*noise(p*17.);
    float sh = texture2D(baked, t).r;
    c *= mix(vec3(.4,.45,.62), vec3(1.08,1.02,.94), sh);
    c = unseen(c, inSight(vP, .1), .3);
    gl_FragColor = vec4(c,1.);
  }`;
const SEA = `precision highp float; varying vec3 vP; uniform float time; uniform vec2 half_; ${COMMON}
  void main(){
    vec2 p = vP.xz; vec2 q = abs(p)-half_-vec2(1.5); float d = length(max(q,0.))+min(max(q.x,q.y),0.);
    float n = noise(p*.35+vec2(time*.18,time*.1))*.6+noise(p*.9-vec2(time*.25,-time*.12))*.4;
    vec3 c = mix(vec3(.12,.55,.58), vec3(.035,.3,.42), smoothstep(0.,16.,d+n*5.)); c += .1*smoothstep(.62,.7,n);
    float foam = smoothstep(1.9,1.2,d + n*2.2 - .7*sin(time*.9+n*5.)); c = mix(c, vec3(.9,.97,.95), foam*.85);
    c += vec3(1.,.93,.75)*smoothstep(.84,.95,noise(p*vec2(2.2,4.6)+vec2(-time*.5,time*.4))*(.55+.6*noise(p*.4+3.)))*.4;
    gl_FragColor = vec4(c,1.);
  }`;
const FLAT_V = `precision highp float; attribute vec3 position; #include<instancesDeclaration>
  uniform mat4 viewProjection; varying vec3 vP; void main(){
  #include<instancesVertex>
  vec4 p = finalWorld*vec4(position,1.); vP = p.xyz; gl_Position = viewProjection*p; }`;
// lights, shadows, sweeps and sparks: uv is the shape, tint the colour and how far along it is
const GLOW_V = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec4 tint; #include<instancesDeclaration>
  uniform mat4 viewProjection; varying vec2 vU; varying vec4 vTint; void main(){
  #include<instancesVertex>
  vU = uv; vTint = tint; gl_Position = viewProjection*finalWorld*vec4(position,1.); }`;
const GLOW = {
  blob: `float r = length(vU*2.-1.); gl_FragColor = vec4(vTint.rgb, vTint.a*smoothstep(1.,.15,r));`,
  halo: `float r = length(vU*2.-1.); gl_FragColor = vec4(vTint.rgb, vTint.a*pow(max(1.-r,0.),2.2));`,
  // a bolt: white at the heart, the caster's colour round it, a dark rim so it stands out on pale stone; a > 1 burns orange inside, a > 2 is ice
  orb: `float r = length(vU*2.-1.), hot = step(1.5, vTint.a), ice = step(2.5, vTint.a); vec3 heart = mix(vec3(1.), vec3(1.,.86,.4), hot-ice), mid = mix(mix(vTint.rgb, vec3(1.), .35), mix(vec3(1.,.5,.1), vec3(.3,.78,1.), ice), hot); vec3 c = mix(heart, mid, smoothstep(.12,.36,r)); c = mix(c, vTint.rgb, smoothstep(.34,.52,r)); c = mix(c, vTint.rgb*.35, smoothstep(.54,.64,r)); gl_FragColor = vec4(c, (1.-smoothstep(.64,.7,r)) + .35*step(.64,r)*pow(max(1.-r,0.)/.36,1.5));`,
  // a new level: a shaft of gold standing on the floor (.a = how much of it is left), and the ring that runs out from its foot
  shaft: `float x = abs(vU.x*2.-1.), y = vU.y, k = vTint.a; float body = smoothstep(1.,.4,x), heart = smoothstep(.45,0.,x), foot = .09*x*x; float rays = .84+.16*cos(x*19.); gl_FragColor = vec4(mix(vTint.rgb, vec3(1.,.93,.5), heart*.85), min(1., k*body*rays*smoothstep(foot,foot+.09,y)*(1.-y*y)*1.25));`,
  wave: `float r = length(vU*2.-1.); float edge = smoothstep(.7,.93,r)*(1.-smoothstep(.93,1.,r)); gl_FragColor = vec4(mix(vTint.rgb, vec3(1.,.97,.8), smoothstep(.86,.93,r)*.6), vTint.a*(edge + .22*(1.-smoothstep(.6,1.,r))));`,
  spark: `vec2 q = vU*2.-1.; gl_FragColor = vec4(mix(vTint.rgb, vec3(1.), max(1.-abs(q.x)*2.,0.)*.8), vTint.a*max(1.-abs(q.x),0.)*smoothstep(1.,.2,abs(q.y)));`,
  // vU.x runs along the cut, .y outwards; the bright edge is where the blade is now
  sweep: `float p = fract(vTint.a)*1.35, k = floor(vTint.a); float tail = smoothstep(p-.75,p,vU.x)*step(vU.x,p); float a = tail*smoothstep(0.,.75,vU.y)*(1.-smoothstep(.93,1.,vU.y))*(1.-smoothstep(1.,1.35,p)); vec3 c = mix(vTint.rgb, vec3(1.), .55*tail);
    if (k > .5) { float e = max(smoothstep(.93,.99,vU.y), k > 2.5 ? 0. : max(smoothstep(.03,.0,vU.x), smoothstep(.97,1.,vU.x))); a = (.5+.5*e)*smoothstep(0.,.3,p); c = vTint.rgb;
      if (k > 1.5) { float q = fract(vTint.a), full = step(vU.y, q), front = smoothstep(.09,0.,q-vU.y)*full; a = max(mix(.62,.94,full), e)*smoothstep(0.,.06,q)*1.25; c = mix(c*mix(.72,1.,full), vec3(1.,.62,.3), max(front*.75, e*.35)); } } // an opponent's: nearly solid red, filling from them outwards, full when it falls
    gl_FragColor = vec4(c, a*.8);`,
  ring: `vec2 q = vU*2.-1.; float r = length(q), a = atan(q.x,q.y); float b = smoothstep(.62,.66,r)*(1.-smoothstep(.74,.78,r))*step(.32, abs(a)); float tip = step(.7,q.y)*step(abs(q.x),(1.-q.y)*.75); gl_FragColor = vec4(vTint.rgb, vTint.a*max(max(b,tip), .16*(1.-smoothstep(.5,.66,r))));`,
};

export function createPaint(scene) {
  const all = [], S = BABYLON.Effect.ShadersStore;
  const make = (name, v, f, attributes, uniforms, defines = [], samplers = []) => {
    S[`${name}VertexShader`] = v; S[`${name}FragmentShader`] = f;
    const m = new BABYLON.ShaderMaterial(name, scene, name, { attributes, uniforms: ["world", "viewProjection", "time", "eye", "hero", "screen", "open", ...uniforms], samplers, defines }); all.push(m); return m;
  };
  const A = ["position", "normal", "color", "uv", "uv2"];
  const out = {
    stone: make("bmStone", VERT, FRAG, A, ["half_"], ["#define HOLE", "#define FOG"], ["sight"]),
    solid: make("bmSolid", VERT, FRAG, A, ["half_"], ["#define HOLE", "#define FOG"], ["sight"]),
    knight: make("bmKnight", VERT, FRAG, [...A, "tint"], [], ["#define TINT"]),
    flag: make("bmFlag", VERT, FRAG, [...A, "tint"], [], ["#define TINT", "#define FLAG", "#define HOLE"]),
    floor: make("bmFloor", FLAT_V, FLOOR, ["position"], ["half_", "ring"], ["#define FOG"], ["baked", "sight", "sunmap", "stain"]),
    sea: make("bmSea", FLAT_V, SEA, ["position"], ["half_"]),
  };
  out.flag.backFaceCulling = false;
  for (const [k, body] of Object.entries(GLOW)) {
    const m = (out[k] = make(`bmGlow_${k}`, GLOW_V, `precision highp float; varying vec2 vU; varying vec4 vTint; void main(){ ${body} }`, ["position", "uv", "tint"], []));
    m.backFaceCulling = false; m.needAlphaBlending = () => true; m.disableDepthWrite = true; m.alphaMode = k === "blob" || k === "ring" || k === "sweep" || k === "orb" || k === "shaft" || k === "wave" ? BABYLON.Constants.ALPHA_COMBINE : BABYLON.Constants.ALPHA_ADD;
  }
  const screen = new BABYLON.Vector2(1, 1), hero = new BABYLON.Vector3(0, 0, 0);
  out.frame = (time, camera, engine, hx, hz, open) => {
    screen.set(engine.getRenderWidth(), engine.getRenderHeight()); hero.set(hx, 0, hz);
    for (const m of all) { m.setFloat("time", time); m.setVector3("eye", camera.position); m.setVector2("screen", screen); m.setVector3("hero", hero); m.setFloat("open", open); }
  };
  return out;
}
