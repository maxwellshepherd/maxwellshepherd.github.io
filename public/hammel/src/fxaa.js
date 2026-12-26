// Edge smoothing on the finished (tone-mapped) picture: catches the bright-window-against-dark-frame steps that multisampling of HDR colours leaves behind.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export class EdgePass extends Pass {
  constructor() {
    super(); this.u = { tC: { value: null }, uPx: { value: new THREE.Vector2(1, 1) } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: `
uniform sampler2D tC; uniform vec2 uPx; varying vec2 vUv;
float L(vec2 u){ return dot(textureLod(tC,u,0.).rgb,vec3(.299,.587,.114)); }
void main(){
  vec4 c=textureLod(tC,vUv,0.); float m=dot(c.rgb,vec3(.299,.587,.114)), n=L(vUv+vec2(0.,uPx.y)), s=L(vUv-vec2(0.,uPx.y)), e=L(vUv+vec2(uPx.x,0.)), w=L(vUv-vec2(uPx.x,0.));
  float hi=max(m,max(max(n,s),max(e,w))), lo=min(m,min(min(n,s),min(e,w))), r=hi-lo; if(r<max(.045,hi*.11)){ gl_FragColor=vec4(c.rgb,1.); return; }
  float ne=L(vUv+uPx), nw=L(vUv+vec2(-uPx.x,uPx.y)), se=L(vUv+vec2(uPx.x,-uPx.y)), sw=L(vUv-uPx);
  float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e), ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s); bool hz=eh>=ev;
  float l1=hz?s:w, l2=hz?n:e, g1=abs(l1-m), g2=abs(l2-m), g=.25*max(g1,g2); float st=hz?uPx.y:uPx.x; float la; if(g1>=g2){ st=-st; la=.5*(l1+m); } else la=.5*(l2+m);
  vec2 u=vUv; if(hz) u.y+=st*.5; else u.x+=st*.5; vec2 o=hz?vec2(uPx.x,0.):vec2(0.,uPx.y); vec2 a=u-o,b=u+o; float da=L(a)-la,db=L(b)-la; bool ra=abs(da)>=g, rb=abs(db)>=g;
  for(int i=0;i<10;i++){ if(ra&&rb) break; float k=i<3?1.:i<6?1.5:i<8?2.5:5.; if(!ra){ a-=o*k; da=L(a)-la; ra=abs(da)>=g; } if(!rb){ b+=o*k; db=L(b)-la; rb=abs(db)>=g; } }
  float pa=hz?vUv.x-a.x:vUv.y-a.y, pb=hz?b.x-vUv.x:b.y-vUv.y; bool na=pa<pb; float off=.5-min(pa,pb)/(pa+pb); bool ok=((na?da:db)<0.)!=(m<la); if(!ok) off=0.;
  float av=(2.*(n+s+e+w)+ne+nw+se+sw)/12., q=clamp(abs(av-m)/r,0.,1.); q=(-2.*q+3.)*q*q; off=max(off,q*q*.55);
  vec2 f=vUv; if(hz) f.y+=off*st; else f.x+=off*st; gl_FragColor=vec4(textureLod(tC,f,0.).rgb,1.);
}` }); this.q = new FullScreenQuad(this.m);
  }
  setSize(w, h) { this.u.uPx.value.set(1 / w, 1 / h); }
  render(r, wb, rb) { this.u.tC.value = rb.texture; r.setRenderTarget(this.renderToScreen ? null : wb); this.q.render(r); }
  dispose() { this.m.dispose(); this.q.dispose(); }
}
