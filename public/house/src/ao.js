// Contact shading: ground-truth style ambient occlusion computed from the depth buffer of the main pass.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const POS = `uniform sampler2D tDepth; uniform mat4 uPI; uniform vec2 uNF; varying vec2 vUv;
float lin(float d){ return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
// the point is rebuilt at the centre of the very pixel its depth was read from: half a pixel of mismatch shows as regular bars on slanted walls
vec3 vpos(vec2 u){ ivec2 S=textureSize(tDepth,0), q=clamp(ivec2(u*vec2(S)),ivec2(0),S-1); float z=lin(texelFetch(tDepth,q,0).r); vec4 p=uPI*vec4((vec2(q)+.5)/vec2(S)*2.-1.,1.,1.); return p.xyz/p.w/(-p.z/p.w)*z; }`;
export class AOPass extends Pass {
  constructor(camera, { scale = .5, radius = .42, strength = 1 } = {}) {
    super(); this.camera = camera; this.scale = scale; const o = { type: THREE.UnsignedByteType, format: THREE.RGFormat, depthBuffer: false }; this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = this.a.clone(); const u = this.u = { tDepth: { value: null }, uPI: { value: new THREE.Matrix4() }, uNF: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uP: { value: new THREE.Vector2() }, uRad: { value: radius }, uStr: { value: strength }, tAO: { value: null }, tC: { value: null }, uDir: { value: new THREE.Vector2() } };
    const M = fs => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false });
    this.gen = M(POS + `uniform vec2 uPx,uP; uniform float uRad;
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
void main(){ float d=textureLod(tDepth,vUv,0.).r; vec3 p=vpos(vUv); float z=-p.z; if(d>=.99999||z>60.){ gl_FragColor=vec4(1.,clamp(z/80.,0.,1.),0.,1.); return; }
 vec3 r=vpos(vUv+vec2(uPx.x,0.)),l=vpos(vUv-vec2(uPx.x,0.)),t=vpos(vUv+vec2(0.,uPx.y)),b=vpos(vUv-vec2(0.,uPx.y)); vec3 dx=vUv.x<uPx.x||(vUv.x+uPx.x<1.&&abs(r.z-p.z)<abs(l.z-p.z))?r-p:p-l, dy=vUv.y<uPx.y||(vUv.y+uPx.y<1.&&abs(t.z-p.z)<abs(b.z-p.z))?t-p:p-b; vec3 n=normalize(cross(dx,dy)), v=normalize(-p);
 float R=uRad*(1.+z*.05); vec2 sr=clamp(vec2(uP.x,uP.y)*R/z*.5,uPx*3.,vec2(.22)); float j=ign(gl_FragCoord.xy), k=ign(gl_FragCoord.yx+17.); float ao=0.; vec2 DS=vec2(textureSize(tDepth,0));
 for(int i=0;i<3;i++){ float a=(float(i)+j)*1.0471976; vec2 w=vec2(cos(a),sin(a)); vec3 sd=normalize(vec3(w,0.)-v*dot(vec3(w,0.),v)), ax=normalize(cross(sd,v)); vec3 np=n-ax*dot(n,ax); float nl=length(np)+1e-5; float g=acos(clamp(dot(np,v)/nl,-1.,1.))*sign(dot(np,sd)); float h1=-1.,h2=-1.;
  for(int s=0;s<5;s++){ float f=(float(s)+.3+k*.7)/5.; f*=f; vec2 o=w*sr*f; float px=length(o*DS); o*=max(1.,2./max(px,1e-4)); /* a sample must reach another pixel: its own pixel would count as a wall in front of it */ vec3 e=vpos(vUv+o)-p; float L=length(e); if(L>1e-4*z) h1=max(h1,mix(-1.,dot(e,v)/L,clamp(1.6-1.6*L/R,0.,1.))); e=vpos(vUv-o)-p; L=length(e); if(L>1e-4*z) h2=max(h2,mix(-1.,dot(e,v)/L,clamp(1.6-1.6*L/R,0.,1.))); }
  float H1=acos(clamp(h1,-1.,1.)),H2=-acos(clamp(h2,-1.,1.)); H1=g+min(H1-g,1.5707963); H2=g+max(H2-g,-1.5707963); ao+=nl*.25*((-cos(2.*H1-g)+cos(g)+2.*H1*sin(g))+(-cos(2.*H2-g)+cos(g)+2.*H2*sin(g))); }
 gl_FragColor=vec4(clamp(ao/3.,0.,1.),clamp(z/80.,0.,1.),0.,1.); }`);
    this.blur = M(POS + `uniform sampler2D tAO; uniform vec2 uDir; void main(){ vec2 c=textureLod(tAO,vUv,0.).rg; float z=lin(textureLod(tDepth,vUv,0.).r); float s=c.r*.25,w=.25; for(int i=-3;i<=3;i++){ if(i==0) continue; vec2 u=vUv+uDir*float(i); float zz=lin(textureLod(tDepth,u,0.).r); float k=exp(-float(i*i)*.16)*.25*max(0.,1.-abs(zz-z)/(.02*z+.01)); s+=textureLod(tAO,u,0.).r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`);
    this.mix = M(POS + `uniform sampler2D tAO,tC; uniform vec2 uPx; uniform float uStr; void main(){ vec4 c=texture2D(tC,vUv); float z=lin(textureLod(tDepth,vUv,0.).r); float s=0.,w=1e-4; for(int i=0;i<4;i++){ vec2 u=vUv+(vec2(float(i&1),float(i>>1))-.5)*uPx; float zz=lin(textureLod(tDepth,u,0.).r); float k=max(.002,1.-abs(zz-z)/(.03*z+.01)); s+=textureLod(tAO,u,0.).r*k; w+=k; } float ao=mix(1.,s/w,uStr*smoothstep(26.,9.,z)); { vec2 q=1./vec2(textureSize(tDepth,0)); float zl=lin(textureLod(tDepth,vUv-vec2(q.x,0.),0.).r),zr=lin(textureLod(tDepth,vUv+vec2(q.x,0.),0.).r),zu=lin(textureLod(tDepth,vUv+vec2(0.,q.y),0.).r),zd=lin(textureLod(tDepth,vUv-vec2(0.,q.y),0.).r); ao=mix(ao,1.,smoothstep(.012*z,.05*z,max(abs(zl+zr-2.*z),abs(zu+zd-2.*z)))); } float L=max(c.r,max(c.g,c.b)); ao=mix(ao,1.,smoothstep(1.2,3.,L)); vec3 al=clamp(c.rgb/(L+1e-4),0.,1.)*clamp(L,0.,.9); vec3 mb=max(vec3(ao),((ao*(al*2.0404-.3324)-(al*4.7951-.6417))*ao+(al*2.7552+.6903))*ao); gl_FragColor=vec4(c.rgb*mb,c.a); }`);
    this.q = new FullScreenQuad();
  }
  setSize(w, h) { const W = Math.max(2, Math.round(w * this.scale)), H = Math.max(2, Math.round(h * this.scale)); this.a.setSize(W, H); this.b.setSize(W, H); this.u.uPx.value.set(1 / W, 1 / H); }
  _draw(r, m, t) { r.setRenderTarget(t); this.q.material = m; this.q.render(r); }
  render(r, wb, rb) { const u = this.u, c = this.camera; u.tDepth.value = rb.depthTexture; u.uPI.value.copy(c.projectionMatrixInverse); u.uNF.value.set(c.near, c.far); u.uP.value.set(c.projectionMatrix.elements[0], c.projectionMatrix.elements[5]); const ac = r.autoClear; r.autoClear = false;
    this._draw(r, this.gen, this.a); u.tAO.value = this.a.texture; u.uDir.value.set(u.uPx.value.x, 0); this._draw(r, this.blur, this.b); u.tAO.value = this.b.texture; u.uDir.value.set(0, u.uPx.value.y); this._draw(r, this.blur, this.a); u.tAO.value = this.a.texture; u.tC.value = rb.texture; this._draw(r, this.mix, this.renderToScreen ? null : wb); r.autoClear = ac; }
  dispose() { this.a.dispose(); this.b.dispose(); this.q.dispose(); for (const m of [this.gen, this.blur, this.mix]) m.dispose(); }
}
