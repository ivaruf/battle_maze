/*
 * paint.js — the shaders. One sun, low in the north-west, so shadows fall towards the player and the caps catch the
 * light; one cool sky for everything it misses. No light objects, no shadow maps: the sun's work on the floor is baked
 * once by arena.js, and knights carry a contact shadow each.
 */
export const SUN = [-0.5, 0.74, 0.44];
const NOISE = `float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }`;
const COMMON = `
  const vec3 SUN = normalize(vec3(${SUN.join(",")}));
  ${NOISE}  float bayer(vec2 p){ vec2 q = mod(floor(p), 4.); float a = mod(q.x + q.y*2., 4.), b = mod(q.x*3. + q.y, 4.); return (a*4. + b + .5) / 16.; }
  // an engraver's shade: lines cut across a surface, p in metres along it, wider the darker it is (0..1). On the figures only, and faintly: all over the stone it was too much
  float cut(vec2 p, float dark){ float l = abs(fract(p.x*.62 + p.y*.78 + (noise(p*.22)-.5)*.8) - .5)*2.; return 1. - .42*smoothstep(dark+.16, dark-.16, l)*smoothstep(.04, .2, dark); }
  #ifdef FOG
  // what your knight sees (sight.js): 1 in the open, 0 behind stone. past lets a wall's own top count as seen
  uniform sampler2D sight; uniform vec3 hero; uniform float open;
  float reach(float a){ vec4 s = texture2D(sight, vec2(a, .5)); return (s.r*65280. + s.g*255.)/65535.*32.; }
  uniform vec2 half_;
  float inSight(vec3 p, float past){ vec2 v = p.xz - hero.xz; float d = length(v), a = atan(v.x, v.y)/6.28318 + .5, w = 1./720., s = 0.;
    for (int i = -2; i <= 2; i++) s += 1. - smoothstep(0., .25, d - reach(a + float(i)*w*.8) - past);
    vec2 q = abs(p.xz) - half_; float sea = smoothstep(-.2, .1, max(q.x, q.y)); // the rocks outside the walls are nobody's secret
    return mix(1., max(s/5.*(1.-smoothstep(23.,27.,d)), sea*.8), open); }
  vec3 unseen(vec3 c, float v, float keep){ float g = dot(c, vec3(.3,.55,.15)); return mix(mix(vec3(g), c, .45)*vec3(.66,.74,.86)*keep, c, v); }
  #endif
  vec3 lit(vec3 base, vec3 N, vec3 V, float metal){
    float up = N.y*.5+.5, sun = max(dot(N, SUN), 0.), front = max(dot(N, normalize(vec3(.25,.5,-.8))), 0.);
    vec3 light = mix(vec3(.27,.29,.35), vec3(.54,.57,.62), up) + vec3(1.,.86,.64)*sun*.8 + vec3(.26,.24,.22)*front;
    vec3 c = base*light;
    vec3 R = reflect(-V, N); float h = R.y*.5+.5;
    vec3 env = mix(vec3(.1,.11,.13), mix(vec3(.72,.68,.6), vec3(.86,.92,.98), smoothstep(.55,.95,h)), smoothstep(.4,.62,h));
    c = mix(c, base*env*1.55, metal*.6);
    c += vec3(1.,.92,.74)*pow(max(dot(normalize(V+SUN), N), 0.), 38.)*metal*.6;
    return max(c, 0.);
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
      base += vec3(.07,.068,.062)*smoothstep(.09,.03,abs(e-.06))*max(N.y+.4,0.); base *= .9+.2*noise(vS*6.); base *= .66+.34*smoothstep(0.,1.1,vP.y);
    } else if (vM.y > 2.5) { base *= .6+.9*noise(vS*3.)*noise(vS*9.+4.)+.3*noise(vS*1.1);
    } else if (vM.y > 1.5) { // the cap: seams, worn edges
      vec2 g = abs(fract(vS/1.1)-.5)*1.1; float e = .55-max(g.x,g.y), one = hash(floor(vS/1.1)); base *= .88+.22*one; base *= mix(.72,1.,smoothstep(.008,.03,e)); base *= .93+.13*noise(vS*5.); base += .05*smoothstep(.06,.03,abs(e-.05));
    }
    #ifndef TINT
    if (vM.x > .5) base *= (.72+.45*noise(vS*7.)); // bronze, tarnished
    #endif
    vec3 c = lit(base, N, V, vM.x);
    #ifdef TINT
    c *= mix(1., cut(vS*vec2(17.,21.), .62 - 1.5*dot(c, vec3(.3,.55,.15))), .45); c *= mix(.3, 1., smoothstep(.04, .3, dot(N, V))); // shade cut into armour and cloth, and ink where a form turns away
    #endif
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
      float e = min(min(f.x, 6.2831*d/n-f.x), min(f.y,1.55-f.y)); c = vec3(.55,.495,.415)*(.9+.17*hash(vec2(floor(a),row))); c *= mix(.76,1.,smoothstep(.01,.05,e));
      float band = smoothstep(9.1,9.16,d)*(1.-smoothstep(11.0,11.06,d)); float key = step(.5, fract((atan(p.x,p.y)/6.2831+.5)*36.)); float in_ = smoothstep(9.35,9.4,d)*(1.-smoothstep(10.75,10.8,d));
      c = mix(c, vec3(.42,.34,.25)*(.93+.14*noise(p*4.)), band*mix(.45,.95,key*in_));
      vec4 s = texture2D(sunmap, p/13.+.5); if (d < 6.4) { c = mix(c, s.rgb, s.a); vec3 V = normalize(eye - vP); c += vec3(.9,.7,.4)*s.a*step(.6,s.r)*(.02+.4*pow(max(dot(normalize(V+SUN),vec3(0.,1.,0.)),0.),30.)); }
    } else { // the lanes: broad flags, worn pale down the middle
      vec2 q = p/1.5; float row = floor(q.y); q.x += hash(vec2(row,3.))*.6; vec2 g = floor(q), f = fract(q)*1.5; if (hash(g+9.) > .55) { f.x = mod(f.x,.75); float hi = min(f.x,.75-f.x); f.x = hi; } else f.x = min(f.x,1.5-f.x);
      float e = min(f.x, min(f.y,1.5-f.y)); c = vec3(.53,.48,.41)*(.88+.2*hash(g)); c *= mix(.74,1.,smoothstep(.01,.05,e));
    }
    vec2 t = vec2(vP.x/half_.x, vP.z/half_.y)*.5+.5; vec4 dye = texture2D(stain, t); c = mix(c, dye.rgb/max(dye.a,.01)*(.55+.6*dot(c,vec3(.3,.55,.15))), dye.a); // rugs, mosaic, petals: the joints of the stone show through
    c *= .93+.14*noise(p*2.1); c *= .97+.06*noise(p*17.);
    float sh = texture2D(baked, t).r;
    c *= mix(vec3(.4,.43,.5), vec3(1.12,1.04,.92), sh);
    c = unseen(c, inSight(vP, .1), .3);
    gl_FragColor = vec4(c,1.);
  }`;
const SEA = `precision highp float; varying vec3 vP; uniform float time; uniform vec2 half_; ${COMMON}
  void main(){
    vec2 p = vP.xz; vec2 q = abs(p)-half_-vec2(1.5); float d = length(max(q,0.))+min(max(q.x,q.y),0.);
    float n = noise(p*.35+vec2(time*.18,time*.1))*.6+noise(p*.9-vec2(time*.25,-time*.12))*.4;
    vec3 c = mix(vec3(.13,.18,.2), vec3(.045,.07,.09), smoothstep(0.,16.,d+n*5.)); float w = abs(fract(n*9.)-.5)*2.; c += vec3(.1,.115,.12)*smoothstep(.72,.95,w)*(.35+.65*smoothstep(.35,.7,n)); // lines of water, as on an old chart
    float foam = smoothstep(1.9,1.2,d + n*2.2 - .7*sin(time*.9+n*5.)); c = mix(c, vec3(.62,.64,.62), foam*.7);
    c += vec3(.8,.76,.66)*smoothstep(.84,.95,noise(p*vec2(2.2,4.6)+vec2(-time*.5,time*.4))*(.55+.6*noise(p*.4+3.)))*.4;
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
  // a circle of runes (spells.js). a: which one of four, +4 for its lines alone, and after the point how strong. The band turns one way, the figure the other
  seal: `float n = floor(vTint.a), k = fract(vTint.a), bare = step(3.5, n); n = mod(n, 4.); vec2 p = vU*2.-1.; float r = length(p); if (r > 1.) discard;
    vec2 at = vec2(mod(n, 2.), 1. - floor(n/2.)); float s = n > 2.5 ? .08 : .3, a = time*s, b = -time*s*1.7; vec2 q = mat2(cos(a),sin(a),-sin(a),cos(a))*p, w = mat2(cos(b),sin(b),-sin(b),cos(b))*p;
    vec2 U = (at + q*.5+.5)*.5, V = (at + w*.5+.5)*.5; float band = texture2D(runes, U).r, fig = texture2D(runes, V).g, haze = texture2D(runes, U, 4.).r + texture2D(runes, V, 4.).g;
    float beat = .8 + .2*sin(atan(p.x,p.y)*3. - time*4.), line = max(band, fig); vec3 magic = n < .5 ? vec3(1.,.56,.12) : n < 1.5 ? vec3(.45,.86,1.) : vec3(1.,.8,.32);
    vec3 c = mix(vTint.rgb, mix(vTint.rgb, magic, 1.-bare), step(r, .7)); c = mix(c, c*c, .45)*1.15; vec3 lit = mix(c, vec3(1.), line*.38*beat);
    float disc = n > 2.5 ? .5*smoothstep(.85,.88,r)*(1.-smoothstep(.96,1.,r)) : .5*(1.-smoothstep(.9,.99,r))*(.75+.25*r); disc *= 1.-bare; float glow = clamp(max(line, haze*1.7*beat), 0., 1.);
    gl_FragColor = vec4(mix(c*.16, lit, glow), min(1., k*1.15)*max(glow, disc));`,
  // something that flies, head at the right with its tail behind. a: 1 magic, 2 fire, 3 frost, and after the point how much of it is left. The outside is the caster's side
  comet: `float n = floor(vTint.a), k = fract(vTint.a); vec2 p = vec2(vU.x*6.-3., vU.y*2.-1.); float d = length(p-vec2(2.,0.)), t = clamp((2.-p.x)/5., 0., 1.), ahead = smoothstep(2.35, 2., p.x);
    float f = noise(vec2(p.x*1.5+time*13., p.y*2.6+n*7.))*.65 + noise(vec2(p.x*3.4+time*21., p.y*5.5))*.35, w = mix(.72, .1, t), y = p.y + (f-.5)*1.3*t; float tail = smoothstep(w, w*.12, abs(y))*pow(1.-t, .8)*ahead, heat;
    if (n < 1.5) { float o = time*22.+p.x*3.2, thin = .15*(1.-t)+.03; heat = tail*.42 + ahead*(1.-t)*.75*(smoothstep(thin,0.,abs(p.y-sin(o)*.5*(1.-t*.5))) + smoothstep(thin,0.,abs(p.y+sin(o)*.5*(1.-t*.5)))); heat = max(heat, .8*(1.-smoothstep(.15,.7,d))); }
    else if (n < 2.5) heat = max(tail*(.45+.85*f), (1.-smoothstep(.12,.82,d+(f-.5)*.3))*1.1);
    else heat = max(tail*(.2+.75*smoothstep(.45,.75,f)), .6*(1.-smoothstep(.1,.75,d)));
    heat *= smoothstep(0., .5, k + heat*.5)*min(1., k*1.6); vec3 mid = n < 1.5 ? mix(vTint.rgb, vec3(1.), .3) : n < 2.5 ? vec3(1.,.4,.05) : vec3(.35,.78,1.), hot = n < 1.5 ? vec3(1.) : n < 2.5 ? vec3(1.,.83,.3) : vec3(.88,.98,1.);
    vec3 c = mix(vTint.rgb*.55, vTint.rgb, smoothstep(.12,.26,heat)); c = mix(c, mid, smoothstep(.28,.42,heat)); c = mix(c, hot, smoothstep(.5,.75,heat)); c = mix(c, vec3(1.,1.,.93), smoothstep(.85,1.05,heat)); gl_FragColor = vec4(c, smoothstep(.1,.28,heat));`,
  // what is left on the ground. a: 0 burnt, with embers going out in the cracks, 1 frost, 2 broken stone; r: a number of its own
  scorch: `float n = floor(vTint.a), k = fract(vTint.a); vec2 p = vU*2.-1., q = p*3.2 + vTint.r*37.; float r = length(p), g = noise(q)*.6+noise(q*2.3)*.4, edge = 1.-smoothstep(.55,.95,r+(g-.5)*.6), vein = abs(noise(q*1.5+9.)-.5)+.35*abs(noise(q*3.7)-.5), fade = smoothstep(0.,.45,k);
    if (n < .5) { float ember = smoothstep(.09,.0,vein)*smoothstep(.25,1.,k)*(1.-r*.6); gl_FragColor = vec4(mix(vec3(.1,.055,.045), mix(vec3(1.,.3,.03), vec3(1.,.85,.35), ember), ember), edge*fade*max(.78*(1.-r*.35), ember)); }
    else if (n < 1.5) { float a = atan(p.x,p.y), fern = smoothstep(.16,.0,abs(fract(a*2.546+g*.8)-.5)*r)*.7 + smoothstep(.07,.0,vein); gl_FragColor = vec4(mix(vec3(.56,.83,.95), vec3(1.), clamp(fern,0.,1.)), edge*fade*(.5+.4*clamp(fern,0.,1.))); }
    else { float a = atan(p.x,p.y)+(g-.5)*.9, crack = smoothstep(.05,.02,abs(fract(a*1.432)-.5)*r)*step(.06,r) + smoothstep(.05,.02,vein)*.8; gl_FragColor = vec4(vec3(.13,.085,.06), edge*fade*clamp(max(crack*.9, .3*(1.-r)),0.,1.)); }`,
  // a new level: a shaft of gold standing on the floor (.a = how much of it is left), and the ring that runs out from its foot
  shaft: `float x = abs(vU.x*2.-1.), y = vU.y, k = vTint.a; float body = smoothstep(1.,.4,x), heart = smoothstep(.45,0.,x), foot = .09*x*x; float rays = .84+.16*cos(x*19.); gl_FragColor = vec4(mix(vTint.rgb, vec3(1.,.93,.5), heart*.85), min(1., k*body*rays*smoothstep(foot,foot+.09,y)*(1.-y*y)*1.25));`,
  wave: `float r = length(vU*2.-1.); float edge = smoothstep(.7,.93,r)*(1.-smoothstep(.93,1.,r)); gl_FragColor = vec4(mix(vTint.rgb, vec3(1.,.97,.8), smoothstep(.86,.93,r)*.6), vTint.a*(edge + .22*(1.-smoothstep(.6,1.,r))));`,
  spark: `vec2 q = vU*2.-1.; gl_FragColor = vec4(mix(vTint.rgb, vec3(1.), max(1.-abs(q.x)*2.,0.)*.8), vTint.a*max(1.-abs(q.x),0.)*smoothstep(1.,.2,abs(q.y)));`,
  // U.x runs along the cut, .y outwards; the bright edge is where the blade is now. The whole numbers in vU are its size (knights.js)
  sweep: `vec2 U = (fract(vU)-.001)/.998; float p = fract(vTint.a)*1.35, k = floor(vTint.a); float tail = smoothstep(p-.75,p,U.x)*step(U.x,p); float a = tail*smoothstep(0.,.75,U.y)*(1.-smoothstep(.93,1.,U.y))*(1.-smoothstep(1.,1.35,p)); vec3 c = mix(vTint.rgb, vec3(1.), .55*tail);
    if (k > .5) { float e = max(smoothstep(.93,.99,U.y), k > 2.5 ? 0. : max(smoothstep(.03,.0,U.x), smoothstep(.97,1.,U.x))); a = (.5+.5*e)*smoothstep(0.,.3,p); c = vTint.rgb;
      if (k > 1.5) { // an opponent's: nearly solid red, filling from them outwards, full when it falls. Struck like the frames of the menus: a bright rim, a row of teeth, a fine line, and embers where it has filled
        float q = fract(vTint.a), n = floor(vU.y), dd = floor(vU.x), lane = mod(dd, 2.), d = (dd-lane)*.05, y = U.y*d; float wide = lane > .5 ? n*.1 : n*.5*(.55+y)/(.55+d), side = k > 2.5 ? 9. : min(U.x,1.-U.x)*wide, end = d-y, D = min(end, side), room = 1.-lane*step(wide, 1.3), z = lane > .5 ? clamp(wide*.55, .6, 1.) : 1.; D /= z; // room: a narrow lane has none for teeth
        float along = end < side ? (lane > .5 ? U.x*max(1.,floor(wide*2.+.5)) : U.x*n) : y*2., tooth = abs(fract(along)*2.-1.), g = noise(vec2(lane > .5 ? U.x*wide*3. : U.x*n*1.5, y*3.-time*2.2)), h = noise(vec2(U.x*n*.7+7., y*1.6-time*.9));
        float at = q*d*1.04+(g-.5)*.22, full = smoothstep(.03,-.03, y-at), front = smoothstep(.34,0.,at-y)*full, vein = smoothstep(.1,.0,abs(g*.6+h*.4-.5))*full*(.45+.55*room), flare = smoothstep(.8,1.,q);
        float rim = 1.-smoothstep(.055,.085,D), teeth = smoothstep(.0,.12, .1+tooth*.24-D)*step(.1,D)*room, line = smoothstep(.03,.012,abs(D-.4))*room, dark = room*step(D,.36)*(1.-max(rim,teeth));
        c = vTint.rgb*mix(.78,.97,full); c = mix(c, vec3(1.,.42,.08), vein*.6); c = mix(c, vec3(1.,.72,.32), front*.8); c = mix(c, vTint.rgb*.34, dark*.85); c = mix(c, mix(vec3(1.,.2,.08), vec3(1.,.78,.4), .25+.75*flare), teeth*.9); c = mix(c, vec3(1.,.8,.45), max(rim, line*.7)*(.75+.25*flare)); c += vec3(.3,.12,.03)*flare*full;
        a = max(mix(.74,.95,full), max(max(rim,teeth),max(line,dark*.9)))*smoothstep(0.,.06,q)*1.25; } }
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
    const m = (out[k] = make(`bmGlow_${k}`, GLOW_V, `precision highp float; varying vec2 vU; varying vec4 vTint; uniform float time; ${k === "seal" ? "uniform sampler2D runes;" : ""} ${NOISE} void main(){ ${body} }`, ["position", "uv", "tint"], [], [], k === "seal" ? ["runes"] : []));
    m.backFaceCulling = false; m.needAlphaBlending = () => true; m.disableDepthWrite = true; m.alphaMode = k === "halo" || k === "spark" ? BABYLON.Constants.ALPHA_ADD : BABYLON.Constants.ALPHA_COMBINE;
  }
  const screen = new BABYLON.Vector2(1, 1), hero = new BABYLON.Vector3(0, 0, 0);
  out.frame = (time, camera, engine, hx, hz, open) => {
    screen.set(engine.getRenderWidth(), engine.getRenderHeight()); hero.set(hx, 0, hz);
    for (const m of all) { m.setFloat("time", time); m.setVector3("eye", camera.position); m.setVector2("screen", screen); m.setVector3("hero", hero); m.setFloat("open", open); }
  };
  return out;
}
