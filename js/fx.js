// Licht, lucht, atmosfeer en nabewerking
import * as THREE from 'three';
import { noiseTex, V, col, lerp } from './util.js?v=2612251155';

// beeld van de server naar een textuur; decoderen gebeurt buiten de hoofdlus
export async function loadImage(path, o = {}) {
  const r = await fetch(new URL('../' + path, import.meta.url)); if (!r.ok) throw new Error(path + ' ' + r.status); const b = await r.blob(), q = { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...o };
  try { return [await createImageBitmap(b, q), false]; } catch { return [await new Promise((k, j) => { const i = new Image(); i.onload = () => k(i); i.onerror = j; i.src = URL.createObjectURL(b); }), true]; }
}
export const ANI = { v: 8 };
export function imgTex(path, o = {}) {
  const t = new THREE.Texture(); t.colorSpace = o.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = Math.min(ANI.v, o.aniso ?? 8); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.ready = loadImage(path).then(([im, f]) => { t.image = im; t.flipY = f; t.needsUpdate = true; return t; }).catch(e => { console.warn('beeld', path, e); return t; }); return t;
}

const GT = {}; export const gtex = (n, srgb = true) => GT[n] ??= imgTex(`ground/${n}.webp`, { srgb });
// reliëf uit hoogte bH zonder extra textuur
export const BUMP = k => `{ vec3 sx=dFdx(vFP),sy=dFdy(vFP); vec2 dh=vec2(dFdx(bH),dFdy(bH)); vec3 r1=cross(sy,normal),r2=cross(normal,sx); float dt=dot(sx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dh.x*r1+dh.y*r2)*${k}); }`;
// Uniforms die alle materialen delen
export const U = {
  uTime: { value: 0 }, uSunV: { value: V(0, 0, -1) }, uFogSun: { value: col(0xffffff) }, uFogSunK: { value: .5 },
  uNoise: { value: null }, uWind: { value: .5 },
  uHeadK: { value: 0 }, uHeadP: { value: V() }, uHeadD: { value: V(0, 0, -1) }, uLampK: { value: 0 }, uLampC: { value: col(0xffb066) }, uWet: { value: 0 },
};

const FOGV = /* glsl */`varying vec3 vFP;`;
export const FOGF = /* glsl */`
varying vec3 vFP; uniform vec3 uSunV,uFogSun; uniform float uFogSunK;
vec3 airFog(vec3 c, vec3 fogCol, float dens){
  float d=length(vFP); float f=1.-exp(-pow(d*dens,1.55)); vec3 vd=vFP/max(d,.001);
  float s=max(dot(vd,uSunV),0.); vec3 fc=mix(fogCol,uFogSun,clamp((pow(s,5.)*.75+pow(s,40.)*.4)*uFogSunK,0.,1.));
  return mix(c,fc,clamp(f,0.,1.));
}`;
const HEADF = /* glsl */`
uniform float uHeadK; uniform vec3 uHeadP,uHeadD;
vec3 headLight(vec3 alb){ if(uHeadK<.01) return vec3(0.); vec3 r=vFP-uHeadP; float d=length(r); vec3 n=r/max(d,.01); float c=dot(n,uHeadD);
  float cone=smoothstep(.90,.995,c); return alb*vec3(1.,.93,.8)*cone*uHeadK*26./(9.+d*d*.035); }`;

// opts: wind ('leaf'|'grass'|'hair'), mipA (alfa-correctie), extraV/F, key
export function patch(mat, o = {}) {
  const prev = o.hook;
  mat.onBeforeCompile = sh => {
    for (const k in U) sh.uniforms[k] = U[k];
    Object.assign(sh.uniforms, o.uniforms || {});
    let v = sh.vertexShader, f = sh.fragmentShader;
    v = v.replace('#include <fog_pars_vertex>', '#include <fog_pars_vertex>\n' + FOGV + '\nuniform float uTime,uWind;\n' + (o.wind === 'hair' ? 'attribute float sway;' : ''))
      .replace('#include <fog_vertex>', '#include <fog_vertex>\n vFP=mvPosition.xyz;');
    if (o.wind === 'leaf') v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
      ip=instanceMatrix[3].xyz;
      #endif
      float ph=ip.x*.35+ip.z*.27; float k=uWind*clamp(position.y*.06,0.,1.); transformed.x+=sin(uTime*1.3+ph)*k*.55+sin(uTime*4.1+ph+position.y*1.7+position.x*2.)*k*.09; transformed.z+=cos(uTime*1.1+ph*1.3)*k*.4+cos(uTime*3.7+position.x*2.1+ph)*k*.09; }`);
    if (o.wind === 'grass') v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
      ip=instanceMatrix[3].xyz;
      #endif
      float g=max(position.y,0.); transformed.x+=(sin(uTime*2.2+ip.x*.4+ip.z*.3)+.5*sin(uTime*5.1+ip.x*1.7))*g*g*uWind*.28; }`);
    if (o.wind === 'hair') { v = v.replace('#include <begin_vertex>', `#include <begin_vertex>
      { float g=sway*sway*uHair; transformed.x+=sin(uTime*9.+position.y*14.+position.x*8.)*g*.045; transformed.y+=g*.10+sin(uTime*11.+position.x*23.)*g*.035; transformed.z+=g*.17+sin(uTime*7.+position.y*9.)*g*.03; }`).replace('uniform float uTime,uWind;', 'uniform float uTime,uWind,uHair;'); }
    if (o.vPars) v = v.replace('#include <common>', '#include <common>\n' + o.vPars);
    if (o.vMain) v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + o.vMain);
    f = f.replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform sampler2D uNoise; uniform float uTime,uLampK,uWet; uniform vec3 uLampC;\n' + FOGF + HEADF + (o.fPars || ''));
    f = f.replace('#include <fog_fragment>', `
      gl_FragColor.rgb+=headLight(diffuseColor.rgb);
      ${o.fEnd || ''}
      #ifdef USE_FOG
      gl_FragColor.rgb=airFog(gl_FragColor.rgb,fogColor,fogDensity);
      #endif`);
    if (o.fColor) f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.fColor);
    if (o.fRough) f = f.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.fRough);
    if (o.fNormal) f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.fNormal);
    if (o.fPhys) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n' + o.fPhys);
    if (o.mipA) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 dx=dFdx(vMapUv*${o.mipA}.),dy=dFdy(vMapUv*${o.mipA}.); float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a*=1.+l*${o.mipK ?? .32}; }`);
    // bladeren: doorschijnend licht tegen de zon in
    if (o.trans) f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      #if NUM_DIR_LIGHTS>0
      { float bl=pow(max(dot(-geometryViewDir,directionalLights[0].direction)*.5+.5,0.),3.); reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*bl*${o.trans.toFixed(2)}; }
      #endif`);
    if (o.fLight) f = f.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + o.fLight);
    if (prev) { const r = prev(v, f, sh); if (r) { v = r[0]; f = r[1]; } }
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  const key = o.key || JSON.stringify([o.wind, o.mipA, o.mipK, o.trans]); mat.customProgramCacheKey = () => key;
  return mat;
}
export const std = (p, o) => patch(new THREE.MeshStandardMaterial(p), o);

/* ---------- lucht ---------- */
export const skyU = {
  uTop: { value: col(0) }, uMid: { value: col(0) }, uHor: { value: col(0) }, uSunW: { value: V(0, .3, -1) }, uSunC: { value: col(0xffffff) }, uFogSun: U.uFogSun, uFogSunK: U.uFogSunK,
  uNoise: U.uNoise, uTime: U.uTime, uCloud: { value: .5 }, uCloudC: { value: col(0xffffff) }, uCloudS: { value: col(0x8899aa) }, uStars: { value: 0 }, uSunSize: { value: 1 }, uStripe: { value: 0 }, uAurora: { value: 0 }, uPw: { value: null }, uPv: { value: null }, uPan: { value: new THREE.Vector4(0, 0, 1, 0) }, uSkyK: { value: 1 },
};
const SKYF = /* glsl */`
precision highp float; varying vec3 vD; uniform vec3 uTop,uMid,uHor,uSunW,uSunC,uFogSun,uCloudC,uCloudS; uniform float uFogSunK,uTime,uCloud,uStars,uSunSize,uStripe,uAurora,uSkyK; uniform sampler2D uNoise,uPw,uPv; uniform vec4 uPan;
vec4 pano(sampler2D t,vec2 u){ vec2 a=dFdx(u),b=dFdy(u); a.x-=floor(a.x+.5); b.x-=floor(b.x+.5); return textureGrad(t,u,a,b); }
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
  vec3 d=normalize(vD); float h=d.y; float hp=max(h,0.);
  vec3 c=mix(uHor,uMid,smoothstep(0.,.2,hp)); c=mix(c,uTop,smoothstep(.12,.7,hp));
  float s=max(dot(d,uSunW),0.);
  c=mix(c,uFogSun,clamp((pow(s,5.)*.75+pow(s,40.)*.4)*uFogSunK*(1.-smoothstep(.0,.55,hp)*.75),0.,1.));
  // zon
  float ang=acos(clamp(s,-1.,1.)); float R=.021*uSunSize; float disc=1.-smoothstep(R*.94,R,ang);
  if(uStripe>.01){ float yy=(d.y-uSunW.y)/R; float b=step(.5+yy*.42,fract(yy*4.5-.1))*step(yy,.35); disc*=1.-b*uStripe; }
  vec3 sc=uSunC; if(uStripe>.01){ float yy=clamp((d.y-uSunW.y)/R*.5+.5,0.,1.); sc=mix(uSunC,mix(vec3(3.,.25,.75),vec3(4.,2.4,.6),yy),uStripe); }
  c+=uSunC*pow(s,300.)*.18*uFogSunK;
  c=mix(c,sc,disc);
  // sterren
  if(uStars>.01&&h>0.){ vec3 q=d*170.; vec3 g=floor(q); float r=hash(g); vec3 f=fract(q)-.5; float st=step(.985,r)*smoothstep(.32,.0,length(f))*(.6+.4*sin(uTime*2.+r*900.)); c+=vec3(.85,.92,1.)*st*uStars*smoothstep(.02,.3,h)*1.6; }
  if(uAurora>.01&&h>0.){ float a=atan(d.x,-d.z); float w=texture2D(uNoise,vec2(a*.22+uTime*.004,uTime*.006)).r; float y=h-.18-w*.35; float k=smoothstep(0.,.03,y)*exp(-y*7.)*(.55+.45*texture2D(uNoise,vec2(a*2.3+uTime*.01,.3)).g); c+=mix(vec3(.05,1.,.55),vec3(.5,.1,.9),clamp(y*4.,0.,1.))*k*uAurora; }
  // vooraf berekende volumetrische wolken en verre landschappen
  float az=atan(d.x,-d.z)/6.2831853+.5, el=asin(clamp(h,-1.,1.));
  if(uPan.x>.001){
    if(h>0.){ float e=el/1.5707963; vec4 w=pano(uPw,vec2(az+uTime*.00004,(-.35+sqrt(.1225+2.6*e))/1.3)); c=mix(c,w.rgb*2.,w.a*uPan.x); }
    float y=(el-uPan.y)*uPan.z; if(y<1.){ vec4 m=pano(uPv,vec2(az,max(y,.004))); c=mix(c,m.rgb*1.25,m.a*uPan.x); }
  }
  if(h<0.) c=mix(c,uHor*.9,clamp(-h*8.-.12,0.,1.));
  gl_FragColor=vec4(c,1.);
}`;
export function makeSky(r = 3800) {
  const m = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=p.xyww; }', fragmentShader: SKYF });
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), m); s.frustumCulled = false; s.renderOrder = -10; return s;
}

/* ---------- nabewerking: bloom, zonnestralen, bewegingsonscherpte, kleur ---------- */
const VS = 'varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }';
const quad = f => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'precision highp float; varying vec2 v; ' + f, depthTest: false, depthWrite: false, toneMapped: false, uniforms: {} });
export class Post {
  constructor(r, samples, ao = 0) {
    this.r = r; this.sc = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q);
    const o = { type: THREE.HalfFloatType, depthBuffer: true, samples };
    this.main = new THREE.WebGLRenderTarget(4, 4, o); this.ao = ao;
    if (ao) { // omgevingsocclusie: donkerte waar dingen de grond en elkaar raken
      const d = this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); d.minFilter = d.magFilter = THREE.NearestFilter; const q = { type: THREE.HalfFloatType, format: THREE.RGFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }; this.a0 = new THREE.WebGLRenderTarget(4, 4, q); this.a1 = new THREE.WebGLRenderTarget(4, 4, q); const au = this.au = { d: { value: d }, nf: { value: new THREE.Vector2(.25, 6000) }, th: { value: new THREE.Vector2(1, 1) }, px: { value: new THREE.Vector2() }, fr: { value: new THREE.Vector2() }, R: { value: 1.15 } };
      this.mA = quad(`uniform sampler2D d; uniform vec2 nf,th,px,fr; uniform float R; float lin(float z){ return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); } vec3 P(vec2 u){ u=(floor(u*fr)+.5)/fr; float z=lin(texture2D(d,u).r); return vec3((u*2.-1.)*th*z,-z); }
        void main(){ vec3 p=P(v+px*.1); float z=-p.z; if(z>150.){ gl_FragColor=vec4(1.,z,0.,1.); return; }
          vec2 o=v+px*.1; vec3 l=P(o-vec2(px.x,0.)),r=P(o+vec2(px.x,0.)),b=P(o-vec2(0.,px.y)),t=P(o+vec2(0.,px.y)); vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p, dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p; vec3 n=normalize(cross(dx,dy));
          float rr=min(R/(z*2.*th.y),.16), no=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.; float RR=R*R*1.6;
          for(int i=0;i<${ao};i++){ float k=(float(i)+.35+no*.6)/${ao}.; float a=float(i)*2.39996+no*6.2831853; vec3 q=P(v+vec2(cos(a)*th.y/th.x,sin(a))*rr*k)-p; float dd=dot(q,q); s+=max(0.,1.-dd/RR)*max(0.,(dot(q,n)-.006*z-.012)/sqrt(dd+1e-4)); }
          gl_FragColor=vec4(mix(clamp(1.-s*${(2.1 / ao).toFixed(4)},0.,1.),1.,smoothstep(70.,150.,z)),z,0.,1.); }`); this.mA.uniforms = au;
      this.mB = quad(`uniform sampler2D t; uniform vec2 dr; void main(){ vec2 c=texture2D(t,v).rg; float s=c.r*.3,w=.3; for(int i=-2;i<3;i++){ if(i==0) continue; vec2 q=texture2D(t,v+dr*float(i)).rg; float k=(abs(float(i))<1.5?.22:.13)*exp(-abs(q.g-c.g)/(.04*c.g+.05)); s+=q.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`); this.mB.uniforms = { t: { value: null }, dr: { value: new THREE.Vector2() } };
    } this.L = 5; this.dn = []; this.up = [];
    for (let i = 0; i < this.L; i++) { this.dn.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); this.up.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })); }
    this.mD = quad(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); 
      c+=texture2D(t,v).rgb*4.; c+=texture2D(t,v+px*vec2(1.,1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px).rgb; c/=8.;
      if(first>.5){ c=min(c,vec3(24.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.85,2.2,l); } gl_FragColor=vec4(c,1.); }`);
    this.mD.uniforms = { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } };
    this.mU = quad(`uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 c=texture2D(t,v+px*vec2(1.,1.)).rgb+texture2D(t,v+px*vec2(-1.,1.)).rgb+texture2D(t,v+px*vec2(1.,-1.)).rgb+texture2D(t,v-px).rgb+2.*(texture2D(t,v+px*vec2(1.4,0.)).rgb+texture2D(t,v-px*vec2(1.4,0.)).rgb+texture2D(t,v+px*vec2(0.,1.4)).rgb+texture2D(t,v-px*vec2(0.,1.4)).rgb); gl_FragColor=vec4(c/12.*k+texture2D(b,v).rgb,1.); }`);
    this.mU.uniforms = { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .9 } };
    this.u = { t: { value: null }, b: { value: null }, blur: { value: 0 }, vp: { value: new THREE.Vector2(.5, .5) }, ca: { value: .0016 }, bk: { value: .55 }, expo: { value: 1 }, time: { value: 0 }, sun: { value: new THREE.Vector3(.5, .5, 0) }, sunC: { value: col(0xffffff) }, asp: { value: 1 }, sat: { value: 1.10 }, sh: { value: col(0x000000) }, hi: { value: col(0xffffff) }, fade: { value: 0 }, flash: { value: 0 }, con: { value: 1.045 }, a: { value: null }, aK: { value: 0 }, px: { value: new THREE.Vector2() }, shp: { value: .30 } };
    this.mF = quad(`uniform sampler2D t,b,a; uniform float aK,shp; uniform vec2 px; uniform float blur,ca,bk,expo,time,asp,sat,fade,flash,con; uniform vec2 vp; uniform vec3 sun,sunC,sh,hi;
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777); const mat3 o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(o*x,0.,1.); }
      void main(){ vec2 r=v-vp; float e=dot(r*vec2(asp,1.),r*vec2(asp,1.)); vec2 cd=(v-.5)*ca*(1.+e*3.);
        vec3 c; float bl=blur*smoothstep(.02,.45,e);
        if(bl>.0015){ c=vec3(0.); float n=fract(sin(dot(v,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<7;i++){ float k=(float(i)+n)/7.; vec2 p=v-r*bl*k; c+=vec3(texture2D(t,p+cd).r,texture2D(t,p).g,texture2D(t,p-cd).b);} c/=7.; }
        else c=vec3(texture2D(t,v+cd).r,texture2D(t,v).g,texture2D(t,v-cd).b);
        if(shp>.01){ vec3 n=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*.25; c+=clamp((c-n)*shp*(1.-smoothstep(0.,.012,bl)),-.12*c-.01,.12*c+.01); }
        if(aK>.01){ float o=texture2D(a,v).r; o=mix(1.,o*o,aK); o=mix(o,1.,clamp(dot(c,vec3(.12,.16,.04)),0.,.45)); c*=o; }
        c+=texture2D(b,v).rgb*bk;
        if(sun.z>.01){ vec2 d=(sun.xy-v)/14.; vec2 p=v; vec3 g=vec3(0.); float w=1.; for(int i=0;i<14;i++){ p+=d; g+=min(texture2D(b,p).rgb,vec3(3.))*w; w*=.93; } float fo=1.-smoothstep(.0,1.1,length((sun.xy-v)*vec2(asp,1.))); c+=g/14.*sunC*fo*sun.z*.42;
          vec3 src=min(texture2D(b,clamp(sun.xy,.01,.99)).rgb,vec3(4.)); float vis=clamp((src.r+src.g)*.22,0.,1.)*sun.z; vec2 ax=vec2(.5)-sun.xy;
          for(int i=0;i<4;i++){ float f=i==0?.55:i==1?.95:i==2?1.45:1.8; float rr=i==0?.035:i==1?.07:i==2?.025:.13; vec2 q=(v-(sun.xy+ax*f))*vec2(asp,1.); float l=length(q); float gg=smoothstep(rr,rr*.75,l)*(.25+.75*smoothstep(rr*.3,rr,l)); c+=(i==0?vec3(.9,.5,.2):i==1?vec3(.2,.6,.5):i==2?vec3(.9,.3,.5):vec3(.25,.3,.7))*gg*vis*.05; } }
        c*=expo; c=aces(c);
        float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat); c+=sh*.10*(1.-l)*(1.-l); c*=mix(vec3(1.),hi,l); c=max(c,0.);
        vec2 q=v-.5; c*=1.-dot(q,q)*.30; 
        c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        c=mix(c,c*c*(3.-2.*c),.22); c+=(fract(sin(dot(v+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5)*.011;
        c=mix(c,vec3(1.),flash); c*=1.-fade; gl_FragColor=vec4(c,1.); }`);
    this.mF.uniforms = this.u;
  }
  size(w, h) { this.main.setSize(w, h); this.u.px.value.set(1 / w, 1 / h); if (this.ao) { const a = Math.max(2, w >> 1), b = Math.max(2, h >> 1); this.a0.setSize(a, b); this.a1.setSize(a, b); this.au.px.value.set(1 / a, 1 / b); this.au.fr.value.set(w, h); } for (let i = 0; i < this.L; i++) { const s = 2 << i, a = Math.max(2, Math.round(w / s)), b = Math.max(2, Math.round(h / s)); this.dn[i].setSize(a, b); this.up[i].setSize(a, b); } this.u.asp.value = w / h; }
  pass(m, t) { this.q.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) {
    const r = this.r; r.setRenderTarget(this.main); r.render(scene, cam);
    const a = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (this.ao && !this.aoOff) { const t = Math.tan(cam.fov * Math.PI / 360); this.au.th.value.set(t * cam.aspect, t); this.au.nf.value.set(cam.near, cam.far); this.pass(this.mA, this.a0); const m = this.mB.uniforms; m.t.value = this.a0.texture; m.dr.value.set(this.au.px.value.x * 1.3, 0); this.pass(this.mB, this.a1); m.t.value = this.a1.texture; m.dr.value.set(0, this.au.px.value.y * 1.3); this.pass(this.mB, this.a0); this.u.a.value = this.a0.texture; this.u.aK.value = 1; } else this.u.aK.value = 0;
    let src = this.main; for (let i = 0; i < this.L; i++) { this.mD.uniforms.t.value = src.texture; this.mD.uniforms.px.value.set(1 / src.width, 1 / src.height); this.mD.uniforms.first.value = i ? 0 : 1; this.pass(this.mD, this.dn[i]); src = this.dn[i]; }
    let up = this.dn[this.L - 1]; for (let i = this.L - 2; i >= 0; i--) { this.mU.uniforms.t.value = up.texture; this.mU.uniforms.b.value = this.dn[i].texture; this.mU.uniforms.px.value.set(1 / up.width, 1 / up.height); this.pass(this.mU, this.up[i]); up = this.up[i]; }
    this.u.t.value = this.main.texture; this.u.b.value = up.texture; this.pass(this.mF, null); r.shadowMap.autoUpdate = a;
  }
}
