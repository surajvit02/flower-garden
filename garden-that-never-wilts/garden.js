// The scene: light, petals, grass, sky, camera and everything the controls can change.
const createGarden = () => {
  const $ = (i) => document.getElementById(i),
    T = window.THREE,
    { geos, K, rnd, mix, cl, ss, lin } = Flowers;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches,
    small = Math.min(innerWidth, innerHeight) < 500 && matchMedia("(pointer:coarse)").matches;
  const R = new T.WebGLRenderer({ canvas: $("c"), antialias: false, powerPreference: "high-performance" });
  if (!R.capabilities.isWebGL2) throw Error("webgl2");
  R.autoClear = false;
  /* ---------- shaders ---------- */
  const U = {
    uT: { value: 0 },
    uTint: { value: new T.Vector3() },
    uNight: { value: 0 },
    uDusk: { value: 0 },
    uFog: { value: new T.Vector3() },
    uFogD: { value: 0.01 },
    uBake: { value: 0 },
    uMoon: { value: new T.Vector3(0, 0.3, -1) },
    uMoonA: { value: 0 },
    uPx: { value: 1 },
    uForm: { value: 0 },
    uHot: { value: new T.Vector4(0, -9, 0, 0) },
    uWind: { value: 1 },
    uInk: { value: new T.Vector3(1, 0.9, 0.62) },
    uHearts: { value: 1 },
  };
  const common = `
uniform float uWind,uT,uNight,uDusk,uFogD,uBake;uniform vec3 uTint,uFog;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 wind(vec3 b,float amt){float g=sin(b.x*.35+uT*.9)+.5*sin(b.z*.6-uT*1.3+b.x*.2);return vec3(g*.05+.02*sin(uT*2.3+b.x*4.+b.z*3.),-.004*g*g,.03*sin(uT*1.1+b.z*.8+b.x))*amt*uWind;}
vec3 fogit(vec3 c,float d){return mix(uFog,c,exp(-pow(d*uFogD,1.5)));}
float moment(float s){return smoothstep(0.,1.,(uNight*1.5-s*.75)/.75);}
`;
  const shade = `
vec3 iri(float x){return .5+.5*cos(6.2832*(x+vec3(.0,.36,.62)));}
vec3 shadeF(vec4 d,vec3 A,vec3 B,vec3 C,float seed,vec3 N,vec3 V,float k){
 float u=d.x,v=d.y,ly=d.z;int kd=int(d.w+.5);
 if(dot(N,V)<0.)N=-N;
 vec3 L=normalize(vec3(-.45,.75,.55));
 float nl=dot(N,L),fr=pow(1.-abs(dot(N,V)),3.);
 float vein=.5+.5*sin(u*26.+sin(v*9.+seed*40.)*.7);
 float edge=max(smoothstep(.72,1.,abs(u))*smoothstep(.2,.5,v),smoothstep(.84,1.,v));
 vec3 c;float ao;
 if(kd==0){c=mix(A,B,smoothstep(.02,.62,v));c=mix(c,C,clamp(smoothstep(.5,1.05,v)*.6+edge*.35,0.,1.));c*=.93+.07*vein;ao=mix(.22,1.,smoothstep(0.,.8,v))*mix(.62,1.,smoothstep(0.,.55,ly));}
 else if(kd==1){c=mix(vec3(.42,.12,.01),vec3(1.,.55,.05),v);ao=mix(.5,1.,v)*(.6+.4*ly);}
 else if(kd==2){c=vec3(.62,.75,.3);ao=.9;}
 else{vec3 a=vec3(.012,.05,.012),b=vec3(.07,.22,.04),e=vec3(.28,.42,.09);if(uBake<.0){a=A;}c=mix(a,b,smoothstep(0.,.6,v));c=mix(c,e,smoothstep(.5,1.,v)*.45+.25*smoothstep(.1,.0,abs(u)));ao=mix(.4,1.,v)*ly;}
 float dif=.5+.5*nl;dif*=dif;
 vec3 day=c*ao*(dif*1.3+.12+.1*N.y)+c*c*max(-nl,0.)*.5*ao+c*fr*.28*ao;
 day*=uBake>.5?vec3(1.):uTint;
 // night: dark petals with light running along their rims and veins
 float rim=pow(max(smoothstep(.45,1.,abs(u))*smoothstep(.12,.45,v),smoothstep(.68,1.,v)),2.2);
 vec3 cs=c*c/(max(c.r,max(c.g,c.b))+.02);vec3 gl=mix(cs*1.5+.01,iri(seed+v*.35+fr*.6+ly*.3)*mix(vec3(1.),cs+.35,.5),kd==3?.4:.3);
 vec2 sg=vec2(u*9.+ly*31.,v*13.+seed*97.);float spark=step(.86,h1(floor(sg)))*smoothstep(.3,.05,length(fract(sg)-.5))*smoothstep(.2,.7,v);
 vec3 ngt=cs*ao*(dif*vec3(.42,.42,.6)+.07)+gl*(rim*1.0+fr*.28+pow(vein,9.)*.1*v)*mix(.55,1.,ao)*(kd==3?.38:1.)+gl*spark*.9;
 return mix(day,ngt,k);}
`;
  // uBed shrinks the original bed away when the visitor wants an empty meadow
  const bed = { value: 1 },
    one = { value: 1 };
  const makeFlowerMat = (uBed) =>
    new T.ShaderMaterial({
      uniforms: { ...U, uBed },
      side: T.DoubleSide,
      vertexShader:
        common +
        `
attribute vec4 data,iP,iQ,iC;attribute vec3 iA,iB;varying vec4 vD;varying vec3 vA,vB,vC,vN,vW;varying float vS,vH;uniform vec4 uHot;uniform float uBed;
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vD=data;vA=iA;vB=iB;vC=iC.rgb;vS=iC.a;vN=rot(iQ,normal);vH=uHot.w*(1.-smoothstep(.02,.06,distance(iP.xyz,uHot.xyz)));vec3 p=rot(iQ,position)*iP.w*uBed*(1.+vH*.14)+iP.xyz*vec3(1.,mix(.3,1.,uBed),1.);
if(uBake<.5)p+=wind(iP.xyz,max(p.y,0.));vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:
        common +
        shade +
        `varying vec4 vD;varying vec3 vA,vB,vC,vN,vW;varying float vS,vH;
void main(){vec3 V=uBake>.5?vec3(0.,0.,1.):normalize(cameraPosition-vW);
 vec3 c=shadeF(vD,vA,vB,vC,vS,normalize(vN),V,uBake>.5?uNight:max(moment(vS),vH*.85));
 if(uBake>.5){gl_FragColor=vec4(sqrt(clamp(c*.5,0.,1.)),1.);return;}
 c*=mix(.3,1.,smoothstep(.35,1.15,vW.y))*(1.+vH*.5);gl_FragColor=vec4(fogit(c,distance(cameraPosition,vW)),1.);}`,
    });
  const flowerMat = makeFlowerMat(bed),
    plantMat = makeFlowerMat(one);
  const inst = (g, list, mat = flowerMat) => {
    const q = new T.InstancedBufferGeometry();
    q.index = g.index;
    for (const k of ["position", "normal", "data"]) q.setAttribute(k, g.attributes[k]);
    const f = (n, s, fn) =>
      q.setAttribute(n, new T.InstancedBufferAttribute(new Float32Array(list.flatMap(fn)), s));
    f("iP", 4, (o) => o.p);
    f("iQ", 4, (o) => o.q);
    f("iA", 3, (o) => K[o.k].a);
    f("iB", 3, (o) => K[o.k].b);
    f("iC", 4, (o) => [...K[o.k].c, o.seed]);
    q.instanceCount = list.length;
    list.forEach((o, i) => {
      (o.refs = o.refs || []).push([q.attributes.iP, i]);
    });
    const m = new T.Mesh(q, mat);
    m.frustumCulled = false;
    return m;
  };
  const quat = (tx, tz, yaw) => {
    const a = new T.Quaternion().setFromEuler(new T.Euler(tx, 0, tz));
    a.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw));
    return [a.x, a.y, a.z, a.w];
  };

  /* ---------- bake every flower to a day and a night atlas for the far field ---------- */
  const COL = 8,
    ROW = 10,
    cell = small ? 224 : 384;
  const quadG = new T.PlaneGeometry(2, 2),
    fsCam = new T.Camera();
  const pass = (fs, u) => {
    const s = new T.Scene();
    const m = new T.Mesh(
      quadG,
      new T.ShaderMaterial({
        uniforms: u,
        depthTest: false,
        depthWrite: false,
        vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
        fragmentShader: "varying vec2 vUv;" + fs,
      }),
    );
    m.frustumCulled = false;
    s.add(m);
    return { s, u };
  };
  const draw = (p, t) => {
    R.setRenderTarget(t);
    R.render(p.s, fsCam);
  };
  const atlas = (() => {
    const s = new T.Scene();
    K.forEach((k, i) => {
      const l = [];
      for (let j = 0; j < 4; j++) {
        const c = j + (i % 2) * 4,
          r = i >> 1,
          el = j % 2 ? 1.05 : 0.2,
          v = j >> 1;
        l.push({
          k: i,
          seed: (i * 0.37 + v * 0.5) % 1,
          p: [c + 0.5, r + 0.5, 0, 0.95],
          q: quat(el + (k.up ? 0.05 : 0.42 + v * 0.2), (v ? 0.3 : -0.25) * (k.up ? 0.4 : 1), v * 2 + i),
        });
      }
      s.add(inst(geos[k.g], l));
    });
    const cam = new T.OrthographicCamera(0, COL, ROW, 0, -5, 5),
      w = COL * cell,
      h = ROW * cell;
    U.uBake.value = 1;
    const ms = new T.WebGLMultisampleRenderTarget(w, h, { format: T.RGBAFormat }),
      src = { t: { value: null } },
      cp = pass("uniform sampler2D t;void main(){gl_FragColor=texture2D(t,vUv);}", src);
    const out = [0, 1].map((n) => {
      U.uNight.value = n;
      R.setRenderTarget(ms);
      R.setClearColor(0, 0);
      R.clear();
      R.render(s, cam);
      const t = new T.WebGLRenderTarget(w, h, {
        generateMipmaps: true,
        minFilter: T.LinearMipmapLinearFilter,
        depthBuffer: false,
      });
      t.texture.anisotropy = 4;
      src.t.value = ms.texture;
      draw(cp, t);
      return t.texture;
    });
    ms.dispose();
    U.uBake.value = 0;
    return out;
  })();
  // small day-time portraits of each flower for the planting menu
  const thumb = (k, px = 112) => {
    const rt = new T.WebGLRenderTarget(px, px, { depthBuffer: false }),
      b = new Uint8Array(px * px * 4),
      c = document.createElement("canvas");
    c.width = c.height = px;
    const x = (k % 2) * 4 + (K[k].up ? 0 : 1),
      p = pass(
        `uniform sampler2D t;void main(){vec4 c=texture2D(t,(vec2(${x}.,${k >> 1}.)+vUv)/vec2(${COL}.,${ROW}.));vec3 d=c.rgb/max(c.a,.01);d=d*d*2.;gl_FragColor=vec4(pow(clamp(d*1.05,0.,1.),vec3(1./2.2)),c.a);}`,
        { t: { value: atlas[0] } },
      );
    draw(p, rt);
    R.readRenderTargetPixels(rt, 0, 0, px, px, b);
    R.setRenderTarget(null);
    const g = c.getContext("2d"),
      im = g.createImageData(px, px);
    for (let y = 0; y < px; y++)
      im.data.set(b.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    g.putImageData(im, 0, 0);
    rt.dispose();
    return c;
  };

  /* ---------- planting ---------- */
  const scene = new T.Scene(),
    F = { x: 0, z: 1.5 },
    RN = small ? 4.6 : 6.6;
  const near = [],
    put = (x, z, s) => near.every((o) => Math.hypot(o.p[0] - x, o.p[2] - z) > (o.p[3] + s) * 0.335);
  const pick = [
    0, 0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 4, 4, 4, 5, 6, 6, 6, 7, 7, 7, 9, 9, 10, 10, 11, 12, 12, 13, 13, 14,
    15, 16, 16,
  ];
  for (let n = 0; n < (small ? 5000 : 9000); n++) {
    const r = RN * Math.sqrt(rnd()),
      a = rnd(6.283),
      x = F.x + Math.sin(a) * r,
      z = F.z - 0.9 + Math.cos(a) * r;
    const k = pick[rnd(pick.length) | 0],
      s = K[k].s * rnd(0.5, 0.78);
    if (!put(x, z, s)) continue;
    const h = (K[k].up ? 1.02 : 1.0) + rnd(-0.14, 0.2) + (k == 12 ? 0.12 : 0);
    near.push({
      k,
      seed: rnd(),
      p: [x, h, z, s],
      q: quat(K[k].up ? rnd(-0.1, 0.25) : rnd(0.35, 0.95), rnd(-0.4, 0.4) * (K[k].up ? 0.5 : 1), rnd(6.28)),
    });
  }
  const heads = near.length;
  for (let n = 0; n < heads * 0.75; n++) {
    const r = RN * Math.sqrt(rnd()),
      a = rnd(6.283),
      k = rnd() < 0.72 ? 17 : 18;
    near.push({
      k,
      seed: rnd(),
      p: [F.x + Math.sin(a) * r, rnd(0.52, 0.82), F.z - 0.9 + Math.cos(a) * r, K[k].s * rnd(0.6, 0.85)],
      q: quat(rnd(-0.1, 0.3), rnd(-0.2, 0.2), rnd(6.28)),
    });
  }
  near.sort((a, b) => b.p[2] - a.p[2]);
  for (const g in geos) {
    const l = near.filter((o) => K[o.k].g == g);
    if (l.length) scene.add(inst(geos[g], l));
  }
  // stems
  const stems = (l, uBed) => {
    const g = new T.CylinderGeometry(1, 1, 1, 5, 6, true);
    g.translate(0, 0.5, 0);
    const q = new T.InstancedBufferGeometry();
    q.index = g.index;
    q.setAttribute("position", g.attributes.position);
    q.setAttribute("normal", g.attributes.normal);
    q.setAttribute("iP", new T.InstancedBufferAttribute(new Float32Array(l.flatMap((o) => o.p)), 4));
    q.setAttribute(
      "iO",
      new T.InstancedBufferAttribute(
        new Float32Array(l.flatMap(() => [rnd(-0.2, 0.2), rnd(-0.35, 0.05)])),
        2,
      ),
    );
    q.instanceCount = l.length;
    l.forEach((o, i) => (o.refs = o.refs || []).push([q.attributes.iP, i]));
    const m = new T.Mesh(
      q,
      new T.ShaderMaterial({
        uniforms: { ...U, uBed },
        vertexShader:
          common +
          `attribute vec4 iP;attribute vec2 iO;uniform float uBed;varying vec3 vN,vW;void main(){float y=position.y;vec3 b=vec3(iP.x+iO.x,0.,iP.z+iO.y);vec3 p=mix(b,iP.xyz-vec3(0.,.04,.0),vec3(y*y,y,y*y));p.xz+=position.xz*.013*step(.001,iP.w);p.y*=uBed*step(.001,iP.w);p+=wind(iP.xyz,p.y);vN=normal;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader:
          common +
          `varying vec3 vN,vW;void main(){vec3 c=vec3(.10,.24,.05)*(.6+.5*dot(normalize(vN),normalize(vec3(-.5,.6,.6))))*smoothstep(-.1,1.1,vW.y);c*=uTint;gl_FragColor=vec4(fogit(c,distance(cameraPosition,vW)),1.);}`,
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
    return q;
  };
  stems(
    near.filter((o) => o.k < 17),
    bed,
  );
  // far field sprites, planted in drifts of one colour
  const vn = (x, y) => {
    const h = (a, b) => {
        const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
        return s - Math.floor(s);
      },
      i = Math.floor(x),
      j = Math.floor(y),
      f = x - i,
      g = y - j,
      u = f * f * (3 - 2 * f),
      w = g * g * (3 - 2 * g);
    return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), w);
  };
  const path = (z) => 7 + Math.sin(z * 0.07) * 6 + z * 0.08;
  {
    const N = small ? 15000 : 34000,
      P = [],
      Q = [],
      drift = [2, 5, 0, 4, 1, 6, 7, 14, 2, 16, 12, 0, 10, 8, 1];
    for (let n = 0; n < N; n++) {
      const r = RN - 0.5 + 105 * Math.pow(rnd(), 1.35),
        a = rnd(6.283),
        x = F.x + Math.sin(a) * r,
        z = F.z - 0.9 + Math.cos(a) * r;
      const pd = Math.abs(x - path(z)),
        onPath = pd < 0.9 + r * 0.012;
      let k;
      if (onPath || rnd() < 0.17) k = rnd() < 0.55 ? 19 : 17;
      else if (rnd() < 0.6)
        k =
          drift[
            Math.floor(
              vn(x * 0.13 + 9, z * 0.13) * 1.3 * vn(x * 0.05, z * 0.05 + 4) * drift.length * 1.6 +
                vn(x * 0.3, z * 0.3) * 2,
            ) % drift.length
          ];
      else k = pick[rnd(pick.length) | 0];
      const s = K[k].s * rnd(0.62, 0.9) * (1 + r * 0.0085);
      P.push(x, (k > 16 ? 0.5 : 0.92) * (1 + r * 0.001) + rnd(-0.15, 0.14), z, s);
      Q.push(k, rnd() < 0.5 ? 0 : 1, rnd(), rnd() < 0.5 ? -1 : 1);
    }
    for (let n = 0; n < (small ? 260 : 620); n++) {
      const r = RN * Math.sqrt(rnd()),
        a = rnd(6.283),
        k = pick[rnd(pick.length) | 0];
      P.push(
        F.x + Math.sin(a) * r,
        0.9 + rnd(-0.1, 0.1),
        F.z - 0.9 + Math.cos(a) * r,
        -K[k].s * rnd(0.6, 0.85),
      );
      Q.push(k, 0, rnd(), 1);
    }
    const q = new T.InstancedBufferGeometry();
    q.index = quadG.index;
    q.setAttribute("position", quadG.attributes.position);
    q.setAttribute("iP", new T.InstancedBufferAttribute(new Float32Array(P), 4));
    q.setAttribute("iK", new T.InstancedBufferAttribute(new Float32Array(Q), 4));
    q.instanceCount = P.length / 4;
    const m = new T.Mesh(
      q,
      new T.ShaderMaterial({
        uniforms: { ...U, tD: { value: atlas[0] }, tN: { value: atlas[1] } },
        alphaToCoverage: true,
        side: T.DoubleSide,
        vertexShader:
          common +
          `attribute vec4 iP,iK;varying vec2 vT;varying vec3 vW;varying float vS,vY;
 void main(){vec3 c=iP.xyz+wind(iP.xyz,1.);vec3 d=normalize(cameraPosition-c);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 up=normalize(mix(vec3(0.,1.,0.),vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),.6));
 float el=step(.42+iK.z*.2,d.y);float col=iK.y*2.+el+mod(iK.x,2.)*4.,row=floor(iK.x/2.);
 vec2 q=position.xy;vT=(vec2(col,row)+.5+.492*q*vec2(iK.w,1.))/vec2(${COL}.,${ROW}.);vY=q.y;vS=iK.z;
 vec3 p=c+(r*q.x+up*q.y)*(iP.w<0.?-iP.w*smoothstep(2.6,6.5,cameraPosition.y):iP.w)*.518;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader:
          common +
          `uniform sampler2D tD,tN;varying vec2 vT;varying vec3 vW;varying float vS,vY;void main(){vec4 a=texture2D(tD,vT),b=texture2D(tN,vT);
 float al=a.a;vec2 dx=fwidth(vT*vec2(${COL * cell}.,${ROW * cell}.));al*=1.+max(0.,log2(max(dx.x,dx.y)))*.3;al=clamp((al-.5)/max(fwidth(al),.001)+.5,0.,1.);if(al<.1)discard;
 vec3 d=a.rgb/max(a.a,.01),n=b.rgb/max(b.a,.01);vec3 c=mix(d*d*2.*uTint,n*n*2.,moment(vS));c*=mix(.45,1.,smoothstep(-.9,.3,vY));
 gl_FragColor=vec4(fogit(c,distance(cameraPosition,vW)),al);}`,
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
  }
  // grass
  {
    const N = small ? 26000 : 80000,
      seg = 4,
      v = [],
      ix = [];
    for (let j = 0; j <= seg; j++) {
      v.push(-1, j / seg, 0, 1, j / seg, 0);
      if (j < seg) {
        const a = j * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const q = new T.InstancedBufferGeometry();
    q.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    q.setIndex(ix);
    const A = [],
      B = [];
    for (let n = 0; n < N; n++) {
      const r = 24 * Math.pow(rnd(), 0.72),
        a = rnd(6.283);
      let x = Math.sin(a) * r,
        z = Math.cos(a) * r;
      x += Math.sin(Math.floor(x * 3) * 9.1) * 0.06;
      A.push(x, rnd(0.55, 1.12), z, rnd(6.283));
      B.push(rnd(0.15, 0.75), rnd(), rnd(0.006, 0.013) * (1 + r * 0.06));
    }
    q.setAttribute("iA", new T.InstancedBufferAttribute(new Float32Array(A), 4));
    q.setAttribute("iB", new T.InstancedBufferAttribute(new Float32Array(B), 3));
    q.instanceCount = N;
    const m = new T.Mesh(
      q,
      new T.ShaderMaterial({
        uniforms: U,
        side: T.DoubleSide,
        vertexShader:
          common +
          `attribute vec4 iA;attribute vec3 iB;varying vec3 vW;varying vec2 vG;void main(){float y=position.y;vec3 d=vec3(sin(iA.w),0.,cos(iA.w)),r=normalize(cross(vec3(0.,1.,0.),mix(d,normalize(cameraPosition-vec3(iA.x,cameraPosition.y,iA.z)),.6)));
 vec3 p=vec3(iA.x,0.,iA.z)+d*iB.x*y*y*iA.y+vec3(0.,y*iA.y*(1.-.3*iB.x*y),0.)+r*position.x*iB.z*(1.-y*y);p+=wind(vec3(iA.x,1.,iA.z),y*y*1.5);vW=p;vG=vec2(y,iB.y);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
        fragmentShader:
          common +
          `varying vec3 vW;varying vec2 vG;void main(){vec3 t=vG.y<.5?vec3(.16,.36,.05):vG.y<.85?vec3(.34,.46,.08):vec3(.55,.48,.18);vec3 c=mix(vec3(.008,.03,.008),t,vG.x*vG.x*.85+.1*vG.x);c*=uTint;gl_FragColor=vec4(fogit(c,distance(cameraPosition,vW)),1.);}`,
      }),
    );
    m.frustumCulled = false;
    scene.add(m);
  }
  // ground
  {
    const m = new T.Mesh(
      new T.CircleGeometry(400, 48).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        uniforms: U,
        vertexShader:
          "varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}",
        fragmentShader:
          common +
          `varying vec3 vW;void main(){float n=h1(floor(vW.xz*6.))*.5+h1(floor(vW.xz*1.7))*.5;float d=distance(cameraPosition,vW);vec3 c=mix(vec3(.02,.06,.012),vec3(.09,.17,.03),n)*mix(.35,1.,smoothstep(5.,30.,d));gl_FragColor=vec4(fogit(c*uTint,d),1.);}`,
      }),
    );
    scene.add(m);
  }
  // sky
  const pal = {
    top: ["#c98a6c", "#b5566e", "#14172d"],
    mid: ["#eaae8c", "#ee7a68", "#2b2d4c"],
    hor: ["#f8cfae", "#ff8c7c", "#56546f"],
  };
  for (const k in pal) pal[k] = pal[k].map((h) => new T.Vector3(...lin(h)));
  const sk = { top: { value: new T.Vector3() }, mid: { value: new T.Vector3() } };
  {
    const m = new T.Mesh(
      new T.SphereGeometry(500, 32, 24),
      new T.ShaderMaterial({
        uniforms: { ...U, ...sk },
        side: T.BackSide,
        depthWrite: false,
        vertexShader:
          "varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}",
        fragmentShader:
          common +
          `uniform vec3 top,mid,uMoon;uniform float uMoonA;varying vec3 vD;
 float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
 float stars(vec2 p,float s,float th){p*=s;vec2 i=floor(p),f=fract(p)-.5;float h=h1(i+7.);vec2 o=(vec2(h1(i+1.3),h1(i+5.7))-.5)*.6;float tw=.6+.4*sin(uT*(1.+h*3.)+h*90.);return step(th,h)*smoothstep(.09,.0,length(f-o))*tw;}
 void main(){vec3 d=normalize(vD);float y=max(d.y,0.);vec3 c=mix(uFog,mid,smoothstep(0.,.2,y));c=mix(c,top,smoothstep(.12,.62,y));
 vec2 q=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)));float cl=ns(q*vec2(3.,14.)+uT*.01)*.6+ns(q*vec2(7.,34.)+3.)*.4;c*=1.+(cl-.5)*.22*smoothstep(0.,.1,y);
 float dk=smoothstep(.3,1.,uDusk)*.35+uNight*.9;c+=dk*(vec3(1.,.95,.88)*stars(q,28.,.82)*1.1+vec3(.8,.88,1.)*stars(q+9.,60.,.86)*.6)*smoothstep(.02,.16,y);
 float a=distance(d,normalize(uMoon));float dm=smoothstep(.0345,.033,a);float cr=.86+.14*ns((d.xy-uMoon.xy)*70.);
 c=mix(c,vec3(2.1,2.05,1.9)*cr,dm*uMoonA);c+=uMoonA*vec3(.5,.52,.66)*(exp(-a*14.)*.4+exp(-a*3.5)*.1);gl_FragColor=vec4(c,1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    m.material.depthFunc = T.LessEqualDepth;
    scene.add(m);
  }

  /* ---------- camera: where the visitor stands and looks ---------- */
  const cam = new T.PerspectiveCamera(48, 1, 0.05, 900),
    D = Math.PI / 180,
    HOME = { x: F.x, z: F.z + 3.1 };
  const view = { x: HOME.x, z: HOME.z, yaw: 0, pitch: -13 * D, air: 0 },
    goal = { ...view };
  const placeCamera = (live) => {
    const k = view.air,
      sway = still ? 0 : Math.min(0.02, 0.012 * cam.aspect) * Math.sin(live * 0.22);
    cam.position.set(
      view.x + Math.sin(view.yaw) * 24 * k,
      1.82 + 0.02 * Math.sin(live * 0.5) + 11 * k,
      view.z + Math.cos(view.yaw) * 24 * k,
    );
    cam.rotation.set(view.pitch - 0.12 * k, view.yaw + sway, 0, "YXZ");
    cam.updateMatrixWorld();
  };

  /* ---------- fireflies ---------- */
  const NT = small ? 1900 : 2800,
    NH = 8,
    HP = 96,
    NA = small ? 420 : 900,
    NF = NT + NH * HP + NA,
    ff = new T.BufferGeometry();
  const tgt = new Float32Array(NF * 3),
    st = new Float32Array(NF * 3),
    inf = new Float32Array(NF * 3);
  for (let i = 0; i < NF; i++) {
    const amb = i >= NT + NH * HP,
      r = mix(3, amb ? 34 : 22, Math.sqrt(rnd())),
      a = rnd(-1.25, 1.25);
    st.set([Math.sin(a) * r, amb ? 1 + rnd() * rnd() * 9 : rnd(0.6, 3.4), 4 - Math.cos(a) * r], i * 3);
    inf.set([rnd(), amb ? 0 : i < NT ? 1 : 2, amb ? rnd(0.5, 1.3) : 1], i * 3);
  }
  ff.setAttribute("position", new T.BufferAttribute(st, 3));
  ff.setAttribute("tg", new T.BufferAttribute(tgt, 3));
  ff.setAttribute("inf", new T.BufferAttribute(inf, 3));
  {
    const m = new T.Points(
      ff,
      new T.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader:
          common +
          `attribute vec3 tg,inf;uniform float uPx,uForm,uHearts;uniform vec3 uInk;varying vec3 vC;
 void main(){float s=inf.x;vec3 w=position+vec3(sin(uT*.5+s*50.),.6*sin(uT*.7+s*90.),cos(uT*.4+s*70.))*.5;float f=0.;bool used=inf.y>.5&&tg.y>-50.;
 if(used){f=clamp((uForm*1.7-s*.7),0.,1.);f=f*f*(3.-2.*f);}
 vec3 p=mix(w,tg,f);p+=vec3(sin(s*60.+f*7.),cos(s*40.+f*6.),0.)*f*(1.-f)*2.2;p+=f*.008*vec3(sin(uT*1.7+s*99.),cos(uT*1.4+s*77.),0.);
 float tw=.55+.45*sin(uT*(1.4+s*2.5)+s*80.);vec3 gold=vec3(1.,.82,.5),txt=uInk,pk=vec3(1.,.3,.52);
 float on=inf.y>.5?smoothstep(.35,1.,uNight)*mix(.5,1.,f):mix(.22,1.,uNight);
 vC=mix(gold,inf.y>1.5?pk:txt,f)*on*mix(tw,.75+.25*tw,f)*mix(1.5,1.7,f);
 if(inf.y>1.5)vC*=mix(1.,uHearts,f);vec4 mv=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(uPx*mix(.05*(inf.z),inf.y>1.5?.05:.052,f)/-mv.z,1.6,uPx*.02);}`,
        fragmentShader: `varying vec3 vC;void main(){float d=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.0,d);gl_FragColor=vec4(vC*(a*a*.75+smoothstep(.5,.2,d)*.9),1.);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 9;
    scene.add(m);
  }
  const cv = document.createElement("canvas"),
    cx = cv.getContext("2d", { willReadFrequently: true });
  // heart outline sampled at even spacing
  const HA = (() => {
    const P = (a) => [
        16 * Math.sin(a) ** 3,
        13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a),
      ],
      L = [0];
    for (let i = 1; i <= 720; i++) {
      const a = P(((i - 1) / 720) * 6.2832),
        b = P((i / 720) * 6.2832);
      L.push(L[i - 1] + Math.hypot(a[0] - b[0], a[1] - b[1]));
    }
    return Array.from(
      { length: HP / 2 },
      (_, i) => (L.findIndex((l) => l >= (L[720] * i) / (HP / 2)) / 720) * 6.2832,
    );
  })();
  let message = "for you";
  const write = () => {
    const txt = message.trim() || "for you",
      asp = cam.aspect;
    let lines = [txt];
    if (txt.length > (asp < 1 ? 10 : 16) && txt.includes(" ")) {
      const w = txt.split(" ");
      let b = 1,
        bd = 99;
      for (let i = 1; i < w.length; i++) {
        const d = Math.abs(w.slice(0, i).join(" ").length - w.slice(i).join(" ").length);
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
      lines = [w.slice(0, b).join(" "), w.slice(b).join(" ")];
    }
    const fs = 200;
    cx.font = fs + 'px "Great Vibes",cursive';
    const tw = Math.max(...lines.map((l) => cx.measureText(l).width));
    cv.width = Math.ceil(tw + 160);
    cv.height = fs * 1.05 * lines.length + 110;
    cx.font = fs + 'px "Great Vibes",cursive';
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillStyle = "#fff";
    cx.strokeStyle = "#fff";
    cx.lineWidth = 3;
    lines.forEach((l, i) => {
      const y = cv.height / 2 + (i - (lines.length - 1) / 2) * fs * 0.98;
      cx.fillText(l, cv.width / 2, y);
      cx.strokeText(l, cv.width / 2, y);
    });
    const im = cx.getImageData(0, 0, cv.width, cv.height).data,
      W = cv.width,
      H = cv.height;
    let pts,
      g = 3;
    do {
      pts = [];
      for (let y = 0; y < H; y += g)
        for (let x = (((y / g) % 2) * g) / 2; x < W; x += g) {
          const a = x | 0;
          if (im[(y * W + a) * 4 + 3] > 120) pts.push([x, y]);
        }
      g += 0.25;
      g = Math.round(g * 4) / 4;
    } while (pts.length > NT && g < 30 && (g = Math.ceil(g)));
    const dist = 9,
      th = Math.tan(24 * D) * dist,
      tw2 = th * asp,
      sc = Math.min(
        (tw2 * (asp < 1 ? 1.5 : 1.62)) / tw,
        (th * (lines.length > 1 ? 0.95 : 0.62)) / (fs * lines.length),
      ),
      base = new T.Vector3(0, 1.82, F.z + 3.1 - dist),
      cy = base.y + dist * Math.tan(4 * D) + th * 0.37;
    tgt.fill(-99);
    pts
      .slice(0, NT)
      .forEach((p, i) =>
        tgt.set([(p[0] - W / 2) * sc + rnd(-0.006, 0.006), cy - (p[1] - H / 2) * sc, base.z], i * 3),
      );
    const hw = Math.min(((tw * sc) / 2) * 1.12, tw2 * 0.84),
      hh = Math.min(H * sc * 0.42, th * 0.34),
      sp = [
        [-0.95, 1.0],
        [-0.28, 1.22],
        [0.2, 1.34],
        [-1.08, -0.1],
        [-0.6, -1.1],
        [0.2, -1.2],
        [0.74, -0.95],
        [1.12, -0.15],
      ];
    if (asp < 1) {
      sp[3] = [-0.9, -1.75];
      sp[7] = [0.5, -1.95];
    }
    sp.forEach(([x, y], h) => {
      const s = th * (h % 3 == 1 ? 0.0052 : 0.0042),
        r = h % 2 ? -0.2 : 0.18,
        X = cl(x * hw, -tw2 * 0.86, tw2 * 0.86);
      for (let i = 0; i < HP; i++) {
        const a = HA[i >> 1],
          q = i % 2 ? 1 : 0.86,
          px = 16 * Math.sin(a) ** 3 * q,
          py = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * q;
        tgt.set(
          [
            X + (px * Math.cos(r) - py * Math.sin(r)) * s,
            cy + y * hh + (px * Math.sin(r) + py * Math.cos(r)) * s,
            base.z - 0.1,
          ],
          (NT + h * HP + i) * 3,
        );
      }
    });
    ff.attributes.tg.needsUpdate = true;
  };

  /* ---------- bloom + grade ---------- */
  let main,
    bl = [],
    dpr = Math.min(devicePixelRatio || 1, small ? 1.5 : 1.75);
  const uD = { t: { value: null }, px: { value: new T.Vector2() }, th: { value: 0 } },
    uUp = { t: { value: null }, px: { value: new T.Vector2() } },
    uC = { t: { value: null }, b: { value: null }, s: { value: 0.3 }, uT: U.uT, n: U.uNight };
  const down = pass(
    `uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=texture2D(t,vUv).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=texture2D(t,vUv+o*px).rgb*2.+texture2D(t,vUv+(i<2?vec2(o.y*2.,0.):vec2(0.,o.y*2.))*px).rgb;}c/=16.;c=min(c,vec3(6.));float l=max(c.r,max(c.g,c.b));c*=th>0.?smoothstep(th,th+.7,l):1.;gl_FragColor=vec4(c,1.);}`,
    uD,
  );
  const up = pass(
    `uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)c+=texture2D(t,vUv+vec2(x,y)*px*1.2).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(c/16.*.85,1.);}`,
    uUp,
  );
  up.s.children[0].material.blending = T.AdditiveBlending;
  up.s.children[0].material.transparent = true;
  const comp = pass(
    `uniform sampler2D t,b;uniform float s,uT,n;void main(){vec3 c=texture2D(t,vUv).rgb+texture2D(b,vUv).rgb*s;c*=.86;c=max(mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.22),0.);c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;c+=(fract(sin(dot(gl_FragCoord.xy+fract(uT)*60.,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(c,1.);}`,
    uC,
  );
  const size = () => {
    const w = innerWidth,
      h = innerHeight;
    R.setPixelRatio(dpr);
    R.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = 48;
    cam.updateProjectionMatrix();
    main && main.dispose();
    bl.forEach((b) => b.dispose());
    const W = Math.round(w * dpr),
      H = Math.round(h * dpr),
      o = {
        type: T.HalfFloatType,
        format: T.RGBAFormat,
        minFilter: T.LinearFilter,
        magFilter: T.LinearFilter,
      };
    main = new T.WebGLMultisampleRenderTarget(W, H, o);
    bl = [];
    for (let i = 1; i < 7; i++)
      bl.push(
        new T.WebGLRenderTarget(Math.max(2, W >> i), Math.max(2, H >> i), { ...o, depthBuffer: false }),
      );
    U.uPx.value = H;
    write();
  };

  /* ---------- the visitor's own flowers ---------- */
  const MAX = 240,
    planted = [],
    groups = {};
  for (const g in geos) {
    const blank = Array.from({ length: MAX }, () => ({ k: 0, seed: 0, p: [0, 0, 0, 0], q: [0, 0, 0, 1] }));
    const m = inst(geos[g], blank, plantMat);
    m.geometry.instanceCount = 0;
    groups[g] = m.geometry;
    scene.add(m);
  }
  const plantedStems = stems(
    Array.from({ length: MAX }, () => ({ p: [0, 0, 0, 0] })),
    one,
  );
  plantedStems.instanceCount = 0;
  let growing = false,
    now = 0;
  const grown = (o) => {
    const a = cl((now - o.born) / 1.1);
    return a >= 1 ? 1 : Math.max(0.001, 1 + 2.2 * Math.pow(a - 1, 3) + 1.2 * Math.pow(a - 1, 2));
  };
  const refreshPlants = () => {
    const n = {};
    growing = false;
    planted.forEach((o, i) => {
      const g = groups[K[o.k].g],
        j = (n[K[o.k].g] = (n[K[o.k].g] ?? -1) + 1),
        e = grown(o),
        k = K[o.k];
      if (now - o.born < 1.1) growing = true;
      const p = [o.x, o.h * Math.min(1, e), o.z, o.s * e];
      g.attributes.iP.setXYZW(j, ...p);
      g.attributes.iQ.setXYZW(j, ...o.q);
      g.attributes.iA.setXYZ(j, ...k.a);
      g.attributes.iB.setXYZ(j, ...k.b);
      g.attributes.iC.setXYZW(j, ...k.c, o.seed);
      plantedStems.attributes.iP.setXYZW(i, ...p);
    });
    for (const g in groups) {
      groups[g].instanceCount = (n[g] ?? -1) + 1;
      for (const a of ["iP", "iQ", "iA", "iB", "iC"]) groups[g].attributes[a].needsUpdate = true;
    }
    plantedStems.instanceCount = planted.length;
    plantedStems.attributes.iP.needsUpdate = true;
  };
  // an original flower steps aside when something is planted on top of it
  const makeRoom = () =>
    near.forEach((o) => {
      const hide = planted.some((q) => Math.hypot(q.x - o.p[0], q.z - o.p[2]) < (q.s + o.p[3]) * 0.36);
      if (hide !== !!o.hidden) {
        o.hidden = hide;
        o.refs.forEach(([a, i]) => {
          a.setW(i, hide ? 0 : o.p[3]);
          a.needsUpdate = true;
        });
      }
    });
  const add = (k, x, z, age = 0) => {
    if (planted.length >= MAX) return false;
    planted.push({
      k,
      x,
      z,
      h: (K[k].up ? 1.05 : 1.04) + rnd(-0.1, 0.16),
      s: K[k].s * rnd(0.55, 0.76),
      seed: rnd(),
      q: quat(K[k].up ? rnd(-0.1, 0.25) : rnd(0.35, 0.8), rnd(-0.35, 0.35) * (K[k].up ? 0.5 : 1), rnd(6.28)),
      born: now - age,
    });
    return true;
  };
  const changed = () => {
    refreshPlants();
    makeRoom();
  };

  /* ---------- pointing at things ---------- */
  const ray = new T.Vector3(),
    aim = (cx, cy) =>
      ray
        .set((cx / innerWidth) * 2 - 1, 1 - (cy / innerHeight) * 2, 0.5)
        .unproject(cam)
        .sub(cam.position)
        .normalize();
  const groundAt = (cx, cy) => {
    const d = aim(cx, cy);
    if (d.y > -0.03) return null;
    const t = (1 - cam.position.y) / d.y,
      x = cam.position.x + d.x * t,
      z = cam.position.z + d.z * t;
    return Math.hypot(x - F.x, z - F.z + 0.9) > 15 ? null : { x, z };
  };
  const flowerAt = (cx, cy) => {
    const d = aim(cx, cy),
      c = cam.position;
    let best = null,
      bt = 1e9;
    const test = (k, x, y, z, s) => {
      const X = x - c.x,
        Y = y - c.y,
        Z = z - c.z,
        t = X * d.x + Y * d.y + Z * d.z;
      if (t < 0.15 || t > bt) return;
      if (X * X + Y * Y + Z * Z - t * t < (s * 0.42) ** 2) {
        bt = t;
        best = { k, x, y, z, s };
      }
    };
    if (bed.value > 0.5) near.forEach((o) => o.k < 17 && !o.hidden && test(o.k, ...o.p));
    planted.forEach((o) => test(o.k, o.x, o.h, o.z, o.s));
    return best;
  };
  let hot = null;
  const tmp = new T.Vector3();
  const project = (o) => {
    tmp.set(o.x, o.y + o.s * 0.45, o.z).project(cam);
    return tmp.z > 1 ? null : { x: ((tmp.x + 1) / 2) * innerWidth, y: ((1 - tmp.y) / 2) * innerHeight };
  };

  /* ---------- every frame ---------- */
  const tint = [
      [1.2, 1.0, 0.82],
      [1.12, 0.72, 0.66],
      [0.2, 0.24, 0.4],
    ].map((v) => new T.Vector3(...v)),
    blend = (o, a, d, n) => o.copy(a[0]).lerp(a[1], d).lerp(a[2], n);
  let hour = 0,
    hourGoal = 0,
    form = 0,
    bedGoal = 1,
    windGoal = 1,
    onFrame = () => {},
    live = 0,
    last = 0,
    slow = 0;
  const frame = () => {
    const du = ss(0, 0.5, hour),
      n = ss(0.5, 1, hour);
    U.uT.value = live;
    U.uDusk.value = du;
    U.uNight.value = n;
    blend(U.uTint.value, tint, du, n);
    blend(U.uFog.value, pal.hor, du, n);
    blend(sk.top.value, pal.top, du, n);
    blend(sk.mid.value, pal.mid, du, n);
    U.uFogD.value = mix(0.0105, 0.015, n);
    U.uMoonA.value = ss(0.55, 0.9, hour);
    U.uMoon.value
      .set(Math.min(0.5, Math.tan(24 * D) * cam.aspect * 0.64), mix(0.02, 0.43, ss(0.55, 1, hour)), -1)
      .normalize();
    U.uForm.value = form;
    placeCamera(live);
    R.setRenderTarget(main);
    R.setClearColor(0, 1);
    R.clear();
    R.render(scene, cam);
    let src = main;
    bl.forEach((b, i) => {
      uD.t.value = src.texture;
      uD.px.value.set(1 / src.width, 1 / src.height);
      uD.th.value = i ? 0 : mix(0.95, 0.5, n);
      draw(down, b);
      src = b;
    });
    for (let i = bl.length - 1; i > 0; i--) {
      uUp.t.value = bl[i].texture;
      uUp.px.value.set(1 / bl[i].width, 1 / bl[i].height);
      draw(up, bl[i - 1]);
    }
    uC.t.value = main.texture;
    uC.b.value = bl[0].texture;
    uC.s.value = mix(0.07, 0.2, n);
    draw(comp, null);
  };
  const tick = (t) => {
    requestAnimationFrame(tick);
    const raw = t - last,
      dt = Math.min(0.05, raw / 1000 || 0);
    last = t;
    now += dt;
    if (!still) live += dt;
    if (raw < 200 && !document.hidden) {
      slow = mix(slow, raw, 0.04);
      if (slow > 30 && now > 2 && dpr > 0.8) {
        dpr *= 0.82;
        slow = 16;
        size();
      }
    }
    const e = still ? 1 : 1 - Math.exp(-dt * 6),
      e2 = still ? 1 : 1 - Math.exp(-dt * 2.6);
    for (const k of ["x", "z", "yaw", "pitch"]) view[k] += (goal[k] - view[k]) * e;
    view.air += (goal.air - view.air) * e2;
    const step = dt * 0.3;
    hour = still ? hourGoal : hour + cl(hourGoal - hour, -step, step);
    const f = hour > 0.82 ? 1 : 0;
    form = still ? f : cl(form + (f ? dt / 3.6 : -dt / 1.4));
    bed.value += (bedGoal - bed.value) * e2;
    if (bedGoal && bed.value > 0.999) bed.value = 1;
    U.uWind.value += (windGoal - U.uWind.value) * e2;
    const h = U.uHot.value;
    h.w += ((hot ? 1 : 0) - h.w) * e;
    if (hot) h.set(hot.x, hot.y, hot.z, h.w);
    if (growing) refreshPlants();
    onFrame(dt);
    frame();
  };
  addEventListener("resize", size);
  size();
  frame();
  document.fonts.load('200px "Great Vibes"').then(write, () => {});
  requestAnimationFrame((t) => {
    last = t;
    tick(t);
  });

  /* ---------- what the controls can do ---------- */
  return {
    flowers: K.slice(0, 17),
    thumb,
    still,
    canvas: $("c"),
    get hour() {
      return hourGoal;
    },
    set hour(v) {
      hourGoal = cl(v);
    },
    get now() {
      return hour;
    },
    look(dx, dy) {
      goal.yaw += dx;
      goal.pitch = cl(goal.pitch + dy, -0.85, 0.6);
    },
    walk(ahead, side) {
      const s = Math.sin(goal.yaw),
        c = Math.cos(goal.yaw);
      goal.x += -s * ahead + c * side;
      goal.z += -c * ahead - s * side;
      const X = goal.x - F.x,
        Z = goal.z - F.z + 0.9,
        d = Math.hypot(X, Z);
      if (d > 4.8) {
        goal.x = F.x + (X / d) * 4.8;
        goal.z = F.z - 0.9 + (Z / d) * 4.8;
      }
    },
    get air() {
      return goal.air > 0.5;
    },
    set air(v) {
      goal.air = v ? 1 : 0;
    },
    home(sky) {
      const w = Math.round(goal.yaw / 6.28319) * 6.28319;
      Object.assign(goal, HOME, { yaw: w, pitch: (sky ? 4 : -13) * D, air: 0 });
    },
    write(t) {
      message = t;
      write();
    },
    ink(h) {
      U.uInk.value.set(...lin(h));
    },
    hearts(v) {
      U.uHearts.value = v ? 1 : 0;
    },
    get bed() {
      return bedGoal > 0;
    },
    set bed(v) {
      bedGoal = v ? 1 : 0;
    },
    wind(v) {
      windGoal = v;
    },
    groundAt,
    flowerAt,
    project,
    select(o) {
      hot = o;
    },
    plant(k, x, z) {
      const ok = add(k, x, z);
      if (ok) changed();
      return ok;
    },
    scatter(k, n) {
      let c = 0;
      for (let i = 0; i < n * 8 && c < n; i++) {
        const r = rnd(1.5, 5.2),
          a = goal.yaw + rnd(-0.55, 0.55),
          x = goal.x - Math.sin(a) * r,
          z = goal.z - Math.cos(a) * r;
        if (planted.some((o) => Math.hypot(o.x - x, o.z - z) < 0.36)) continue;
        if (!add(k, x, z, -c * 0.07)) break;
        c++;
      }
      changed();
      return c;
    },
    undo(n = 1) {
      planted.splice(-n);
      changed();
    },
    clear() {
      planted.length = 0;
      changed();
    },
    get count() {
      return planted.length;
    },
    save() {
      return planted.map((o) => [o.k, +o.x.toFixed(2), +o.z.toFixed(2)]);
    },
    load(l) {
      for (const [k, x, z] of l) if (K[k]?.name && isFinite(x) && isFinite(z)) add(k, x, z, 9);
      changed();
    },
    set onFrame(f) {
      onFrame = f;
    },
    stats: () => ({ dpr, slow, near: near.length, hour, form, view: { ...view }, bed: bed.value }),
  };
};
