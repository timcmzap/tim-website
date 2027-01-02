/* A small path tracer: it follows light around the scene the way a camera would
 * see it. One pass keeps three kinds of light apart (daylight, dusk sky, lamps),
 * so finish.py can mix day or dusk, with the lights off or on, from one render. */
import * as THREE from 'three';
import { MeshBVH, MeshBVHUniformStruct, FloatVertexAttributeTexture, BVHShaderGLSL, SAH } from 'three-mesh-bvh';

const FRAG = /* glsl */`
precision highp float; precision highp int; precision highp isampler2D; precision highp usampler2D; precision highp sampler2D;
${BVHShaderGLSL.common_functions}
${BVHShaderGLSL.bvh_struct_definitions}
${BVHShaderGLSL.bvh_ray_functions}
layout(location=0) out vec4 oDay; layout(location=1) out vec4 oDusk; layout(location=2) out vec4 oLamp; layout(location=3) out vec4 oAux;
uniform BVH bvh; uniform sampler2D nrmTex, matTex; uniform vec2 size; uniform vec2 origin; uniform vec2 full;
uniform vec3 camPos, camF, camR; uniform vec4 frame; uniform float focus; uniform uint pass;
uniform vec3 sunDir; uniform vec3 sunE; uniform int nLamps; uniform sampler2D lampTex; uniform float skyMul;
#define PI 3.14159265359
uvec4 st;
void seed(uvec2 p, uint s){ st = uvec4(p, s, p.x*1973u + p.y*9277u + s*26699u); }
uvec4 pcg(){ st = st*1664525u + 1013904223u; st.x += st.y*st.w; st.y += st.z*st.x; st.z += st.x*st.y; st.w += st.y*st.z; st ^= st >> 16u; st.x += st.y*st.w; st.y += st.z*st.x; st.z += st.x*st.y; st.w += st.y*st.z; return st; }
vec4 rnd(){ return vec4(pcg())/4294967296.0; }
float h1(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s/.9375; }

/* ---------- Sky ---------- */
float skyline(float az){ return .045 + .055*vn(vec3(az*7.,1.,3.)) + .03*step(.45,fract(az*5.3+.3*vn(vec3(az*3.,9.,2.)))) + .018*vn(vec3(az*60.,4.,7.)); }
float clouds(vec3 d){ vec2 q = d.xz/(d.y+.12); float c = fbm(vec3(q*1.1, 4.2)); return smoothstep(.46,.78,c)*smoothstep(.0,.25,d.y); }
vec3 skyDay(vec3 d, bool sun){
  float az = atan(d.x,d.z);
  if(d.y < skyline(az)) return d.y < 0. ? vec3(.20,.19,.17) : mix(vec3(.10,.13,.07), vec3(.30,.21,.16), step(.5,vn(vec3(az*22.,2.,2.))));
  float t = pow(clamp(1.-d.y,0.,1.),3.);
  vec3 c = mix(vec3(.25,.43,.78), vec3(.78,.88,1.02), t);
  c += vec3(1.,.78,.5)*.55*pow(max(dot(d,sunDir),0.),24.);
  c = mix(c, vec3(1.25,1.22,1.18), clouds(d)*.85);
  if(sun && dot(d,sunDir) > .99985) c += min(sunE*400., vec3(60.));
  return c*skyMul;
}
vec3 skyDusk(vec3 d){
  float az = atan(d.x,d.z);
  if(d.y < skyline(az)) return vec3(.012,.013,.017);
  float t = pow(clamp(1.-d.y,0.,1.),4.);
  vec3 c = mix(vec3(.060,.082,.145), vec3(.19,.195,.265), t);
  vec3 w = normalize(vec3(-.75,.0,.62)); c += vec3(.62,.27,.13)*pow(max(dot(normalize(vec3(d.x,0,d.z)),w),0.),3.)*pow(clamp(1.-d.y,0.,1.),7.);
  return c;
}

/* ---------- Surfaces ---------- */
float shine=1.; // how mirror-like the surface gets seen edge-on. Solar glass is coated to stop it
struct Surf { vec3 c; float rough; float f0; float metal; vec3 n; vec3 e; float leaf; float coat; int type; int flag; };
vec4 M(int id, int k){ return texelFetch(matTex, ivec2(k,id), 0); }
vec3 tangent(vec3 n){ return abs(n.y) > .75 ? vec3(1,0,0) : normalize(cross(vec3(0,1,0), n)); }
void brick(vec3 p, vec3 n, float bond, vec3 A, vec3 B, vec3 mortar, float k, inout Surf s){
  vec3 T = tangent(n), V = abs(n.y)>.75 ? vec3(0,0,1) : vec3(0,1,0); float u = dot(p,T)+200., v = dot(p,V)+75.;
  float H=.075, row=floor(v/H), w, x, cell; float fv = v-row*H;
  if(bond > .5){ float P=.3375; x = u + mod(row,2.)*P*.5; cell=floor(x/P)*2.; x=mod(x,P); w=.225; if(x>=w){ x-=w; w=.1125; cell+=1.; } }
  else { float P=.225; x = u + mod(row,2.)*P*.5; cell=floor(x/P); x=mod(x,P); w=P; }
  float r = h2(vec2(cell*1.37+3., row*2.11)), r2 = h2(vec2(cell*3.1+11., row*1.7+5.));
  float wob = (vn(vec3(u,v,1.)*42.)-.5)*.0035; float j=.0052;
  float dx = min(x, w-x)-j+wob, dv = min(fv, H-fv)-j+wob; float d = min(dx,dv); float m = smoothstep(-.0006,.0022,d);
  float grain = vn(p*170.)*.5+vn(p*60.)*.5;
  vec3 c = mix(A,B,smoothstep(.1,.95,r)); c *= .80+.34*r2; if(r2>.93) c *= vec3(.52,.50,.56); if(r2<.05) c = mix(c, vec3(.62,.40,.27), .5);
  c *= .84+.32*grain; c = mix(c, c*vec3(.72,.70,.72), smoothstep(.55,.85,vn(p*9.+r*20.))*.6);
  float g = vn(p*230.); vec3 mo = mortar*(.80+.34*g)*(.86+.28*fbm(p*1.7));
  s.c = mix(mo, c, m); float edge = smoothstep(.007,.0,d)*m; vec3 dir = (dx<dv) ? T*(x<w*.5?-1.:1.) : V*(fv<H*.5?-1.:1.);
  s.n = normalize(n + dir*edge*.55*k + (T*(vn(p*120.)-.5)+V*(vn(p*120.+9.)-.5))*.35*k); s.rough = mix(.95,.82,m);
}
void weather(vec3 p, vec3 n, float amt, inout Surf s){
  float a = fbm(vec3(p.x*.55,p.y*.35,p.z*.55)); float streak = fbm(vec3(dot(p,tangent(n))*6.,p.y*.45,3.));
  s.c *= 1. - amt*.34*smoothstep(.45,.8,a) - amt*.22*smoothstep(.5,.85,streak);
  float base = smoothstep(.75,.0,p.y+.35*vn(p*5.)); s.c = mix(s.c, s.c*vec3(.62,.63,.55), base*amt*.75);
}
Surf surf(int id, vec3 p, vec3 n, float sd){
  vec4 a=M(id,0), b=M(id,1), c=M(id,2), e=M(id,3); Surf s; s.type=int(a.w+.5); s.flag=int(c.w+.5);
  s.c=a.rgb; s.rough=b.w; s.f0=c.x; s.metal=c.y; s.n=n; s.e=vec3(0); s.leaf=0.; s.coat=0.; shine=1.;
  float bump=c.z; vec3 T=tangent(n), V=cross(n,T);
  if(s.type==1){ brick(p,n,e.w,a.rgb,b.rgb,e.rgb,bump,s); weather(p,n,.8,s); }
  else if(s.type==2){ // painted render
    float g=fbm(p*38.); s.c*=.93+.10*g; s.n=normalize(n+(T*(vn(p*95.)-.5)+V*(vn(p*95.+5.)-.5))*bump); weather(p,n,.42,s); }
  else if(s.type==3){ // pebbledash
    vec3 q=p*75.; float g=vn(q); s.c=mix(a.rgb,b.rgb,smoothstep(.3,.75,vn(q*1.0+31.)))*(.62+.55*g); s.n=normalize(n+(T*(vn(q+7.)-.5)+V*(vn(q+13.)-.5))*1.5*bump); weather(p,n,.7,s); }
  else if(s.type==4){ // slate or tile, one piece at a time
    s.c=mix(a.rgb,b.rgb,smoothstep(.05,.95,fract(sd*7.13)))*(.80+.40*fract(sd*31.7)); float g=fbm(p*vec3(14.,14.,14.)+sd*40.); s.c*=.78+.44*g;
    float li=smoothstep(.66,.80,fbm(p*7.+3.))*smoothstep(.35,.7,vn(p*.9)); s.c=mix(s.c, vec3(.42,.42,.33), li*.55*e.w);
    float mo=smoothstep(.60,.78,fbm(p*3.1+20.)); s.c=mix(s.c, vec3(.10,.13,.045)*(.7+.8*vn(p*60.)), mo*.55*e.w);
    s.n=normalize(n+(T*(vn(p*34.+sd*9.)-.5)+V*(vn(p*34.+sd*5.)-.5))*bump); s.rough=clamp(b.w+(g-.5)*.25,.2,1.); }
  else if(s.type==5){ // gloss or satin paint
    s.c*=.95+.08*fbm(p*9.); s.n=normalize(n+(T*(vn(p*vec3(60.,14.,60.))-.5))*bump); }
  else if(s.type==7){ s.rough=.0; }
  else if(s.type==8){ // soil and turf under the blades
    float g=fbm(p*6.); s.c=mix(a.rgb,b.rgb,g)*(.6+.6*vn(p*90.)); }
  else if(s.type==9){ // asphalt
    float g=vn(p*140.), k=vn(p*320.); s.c=a.rgb*(.62+.5*g+.35*step(.86,k)); s.c*=.82+.34*fbm(p*.8); s.n=normalize(n+(vec3(vn(p*150.)-.5,0.,vn(p*150.+7.)-.5))*.8*bump); }
  else if(s.type==10){ // paving slabs, e.xy = size
    vec2 q=p.xz/e.xy; float row=floor(q.y); q.x+=mod(row,2.)*.5*e.w; vec2 id2=floor(q), f=fract(q); vec2 dd=min(f,1.-f)*e.xy; float d=min(dd.x,dd.y); float m=smoothstep(.003,.007,d);
    float r=h2(id2+7.); s.c=mix(a.rgb,b.rgb,r)*(.80+.34*fbm(p*11.+r*30.)); s.c*=.86+.3*vn(p*160.); s.c=mix(vec3(.10,.095,.075),s.c,m); float st2=smoothstep(.5,.8,fbm(p*1.3+40.)); s.c*=1.-.28*st2;
    s.n=normalize(n+vec3(h2(id2)-.5,0,h2(id2+3.)-.5)*.02+(vec3(vn(p*90.)-.5,0,vn(p*90.+4.)-.5))*.25*bump); }
  else if(s.type==11){ // leaf
    float q=fract(sd*13.7); s.c=mix(a.rgb,b.rgb,q)*(.72+.56*fract(sd*57.3)); s.leaf=e.w; }
  else if(s.type==12){ // bark
    float g=fbm(p*vec3(40.,7.,40.)); s.c=mix(a.rgb,b.rgb,g)*(.6+.7*g); s.n=normalize(n+(T*(vn(p*vec3(60.,9.,60.))-.5))*1.1); }
  else if(s.type==13){ s.e=e.rgb; }
  else if(s.type==14){ // cloth
    float g=.5+.5*sin(p.y*900.)*sin(dot(p,T)*900.); s.c*=.88+.12*g; s.leaf=e.w; s.e=e.rgb; }
  else if(s.type==15){ // stone and concrete
    float g=fbm(p*8.); s.c=mix(a.rgb,b.rgb,g)*(.80+.36*vn(p*130.)); s.n=normalize(n+(T*(vn(p*70.)-.5)+V*(vn(p*70.+3.)-.5))*bump); weather(p,n,.55,s); }
  else if(s.type==16){ // solar cells; seeds carry the panel, faces are laid out by the model
    shine=.2; float g=vn(p*20.); s.c=mix(a.rgb,b.rgb,fract(sd*9.7))*(.9+.2*g); }
  else if(s.type==17){ // car paint
    s.coat=1.; float fl=pow(1.-abs(n.y),2.); s.c*=.92+.08*fl; }
  else if(s.type==19){ // ashlar, dressed blocks
    vec3 Vv=vec3(0,1,0); float u=dot(p,T)+90., v=p.y+30.; float H=.3,row=floor(v/H); float x=u+mod(row,2.)*.3; float cell=floor(x/.6); vec2 f=vec2(x-cell*.6, v-row*H); float d=min(min(f.x,.6-f.x),min(f.y,H-f.y)); float m=smoothstep(.0015,.0035,d);
    float r=h2(vec2(cell,row)); s.c=mix(a.rgb,b.rgb,r)*(.86+.26*fbm(p*7.+r*9.))*(.92+.12*vn(p*150.)); s.c*=mix(.62,1.,m); s.n=normalize(n+(T*(vn(p*80.)-.5)+Vv*(vn(p*80.+3.)-.5))*bump); weather(p,n,.8,s); }
  else if(s.type==20){ // unglazed white model, for next door
    s.c=a.rgb*(.985+.03*vn(p*40.)); }
  return s;
}

/* ---------- Tracing ---------- */
struct Hit { float t; vec3 p; vec3 n; vec3 g; int id; float sd; };
bool trace(vec3 o, vec3 d, out Hit h){
  uvec4 fi; vec3 fn, bc; float side, dist; 
  if(!bvhIntersectFirstHit(bvh,o,d,fi,fn,bc,side,dist)) return false;
  vec4 a=textureSampleBarycoord(nrmTex,bc,fi.xyz); vec4 a0=texelFetch1D(nrmTex, fi.x);
  h.t=dist; h.p=o+d*dist; h.g=fn; h.id=int(floor(a0.w)); h.sd=fract(a0.w); h.n=normalize(a.xyz); if(dot(h.n,h.g)<0.) h.n=-h.n; if(dot(h.n,d)>-.02) h.n=h.g; return true;
}
int typeOf(int id){ return int(M(id,0).w+.5); }
int flagOf(int id){ return int(M(id,2).w+.5); }
/* How much light gets from o along d. Glass dims it, and leaves let a little by. */
float vis(vec3 o, vec3 d, float maxT){
  float v=1.; for(int i=0;i<6;i++){ Hit h; if(!trace(o,d,h)) return v; if(h.t>maxT) return v; int t=typeOf(h.id); if(t==7){ v*=.78; o=h.p+d*.0008; maxT-=h.t+.0008; } else return 0.; } return 0.;
}
void basis(vec3 n, out vec3 t, out vec3 b){ float s=n.z>=0.?1.:-1.; float a=-1./(s+n.z), c=n.x*n.y*a; t=vec3(1.+s*n.x*n.x*a, s*c, -s*n.x); b=vec3(c, s+n.y*n.y*a, -n.y); }
vec3 cosDir(vec3 n, vec2 r){ vec3 t,b; basis(n,t,b); float q=sqrt(r.x), f=6.2831853*r.y; return normalize(t*q*cos(f)+b*q*sin(f)+n*sqrt(max(0.,1.-r.x))); }
vec3 F(vec3 f0, float c){ return f0+(shine-f0)*pow(clamp(1.-c,0.,1.),5.); }
float D(float nh, float a){ float a2=a*a, d=nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }
float Vis(float nl, float nv, float a){ float a2=a*a; return .5/max(1e-5, nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)); }
vec3 shade(Surf s, vec3 v, vec3 l){
  float nl=dot(s.n,l); if(nl<=0.) return s.leaf>0. ? s.c*vec3(1.1,1.2,.7)*s.leaf*(-nl)/PI : vec3(0);
  vec3 h=normalize(v+l); float nv=max(dot(s.n,v),.02), nh=max(dot(s.n,h),0.), vh=max(dot(v,h),0.); float a=max(s.rough*s.rough,.003);
  vec3 f0=mix(vec3(s.f0),s.c,s.metal), f=F(f0,vh); vec3 r=(1.-f)*(1.-s.metal)*(1.-s.leaf*.5)*s.c/PI; if(s.rough>.09) r+=f*min(D(nh,a)*Vis(nl,nv,a),40.);
  if(s.coat>0.){ float fc=.04+.96*pow(1.-vh,5.); r=r*(1.-fc); } return r*nl;
}
void main(){
  uvec2 px=uvec2(gl_FragCoord.xy+origin); seed(px,pass); vec4 r=rnd();
  /* a soft-edged pixel, which is kinder to thin lines than a square one */
  vec2 j=vec2(r.x+r.y, r.z+r.w)*.5; vec2 uv=(vec2(px)+mix(vec2(r.x,r.z),j,.5))/full;
  vec3 ro=camPos, rd=normalize(camF*focus + camR*mix(frame.x,frame.y,uv.x) + vec3(0,1,0)*mix(frame.z,frame.w,uv.y));
  vec3 thr=vec3(1), day=vec3(0), dusk=vec3(0), lamp=vec3(0); float aDay=1., aDusk=1.; bool primary=true, sharp=true; vec3 alb=vec3(0); float near=0.; int bounce=0; 
  for(int i=0;i<18;i++){
    Hit h; if(!trace(ro,rd,h)){ if(primary){ aDay=0.; aDusk=0.; break; } day+=min(thr*skyDay(rd,sharp),vec3(24.)); dusk+=thr*skyDusk(rd); break; }
    Surf s=surf(h.id,h.p,h.n,h.sd); vec3 v=-rd;
    if((s.flag&1)!=0 && primary){ ro=h.p+rd*.002; continue; }                 // the houses over the road: seen only in the windows
    if((s.flag&2)!=0 && primary){                                               // the page itself, which only takes a shadow
      vec4 q=rnd(); vec3 t,b; basis(sunDir,t,b); float a=6.2831*q.x, m=.012*sqrt(q.y); vec3 l=normalize(sunDir+(t*cos(a)+b*sin(a))*m);
      float vs=vis(h.p+h.g*.002,l,1e4), vk=vis(h.p+h.g*.002,cosDir(h.g,q.zw),14.); aDay=1.-(.62*vs+.38*vk); aDusk=1.-vk; aDay*=.62; aDusk*=.75; break; }
    if(s.type==7){                                                              // thin glass, each pane very slightly out of true
      vec3 n=normalize(h.n+(vec3(fract(h.sd*17.),fract(h.sd*37.),fract(h.sd*71.))-.5)*.012+(vec3(vn(h.p*1.7+h.sd*50.),vn(h.p*1.7+70.),0.)-.5)*.0035); if(dot(n,v)<.01) n=h.g; float c=dot(n,v); float f=.095+.905*pow(1.-c,5.);
      if(rnd().x<f){ rd=reflect(rd,n); if(dot(rd,h.g)<=0.) rd=reflect(-v,h.g); ro=h.p+h.g*.0008; if(primary) alb=vec3(.3); primary=false; } else { thr*=vec3(.90,.94,.92); ro=h.p+rd*.0008; }
      continue; }
    if(s.type==13){ if(sharp||(s.flag&4)==0) lamp+=min(thr*s.e,vec3(bounce>0?6.:60.)); alb=max(alb,vec3(.8)); break; }
    if(primary){ alb=s.c; if(s.type==20) near=1.; } primary=false; sharp=false; if(s.type==14) lamp+=min(thr*s.e,vec3(4.));
    vec3 o=h.p+h.g*.0009; vec4 q=rnd();
    { vec3 t,b; basis(sunDir,t,b); float a=6.2831*q.x, m=.010*sqrt(q.y); vec3 l=normalize(sunDir+(t*cos(a)+b*sin(a))*m); vec3 f=shade(s,v,l); bool back=dot(h.g,l)<0.;
      if(max(f.x,max(f.y,f.z))>0. && (!back || s.leaf>0.)) day+=min(thr*f*sunE*vis(back?h.p-h.g*.0009:o,l,1e4), vec3(20.)); }
    if(nLamps>0){ /* pick one lamp, favouring those that are near and bright */
      float W=0., wk=0.; int k=-1; float u=q.z; for(int L=0;L<nLamps;L++){ vec4 a=texelFetch(lampTex,ivec2(0,L),0), b=texelFetch(lampTex,ivec2(1,L),0); vec3 e=a.xyz-o; float ww=b.g/max(dot(e,e),.05); if(dot(e,s.n)<-a.w&&s.leaf<=0.) continue; W+=ww; float pr=ww/W; if(u<pr){ k=L; wk=ww; u/=pr; } else u=(u-pr)/(1.-pr); }
      if(k>=0){ vec4 A=texelFetch(lampTex,ivec2(0,k),0), B=texelFetch(lampTex,ivec2(1,k),0); vec3 c=A.xyz+(rnd().xyz-.5)*2.*A.w; vec3 l=c-o; float d2=dot(l,l), dl=sqrt(d2); l/=dl; vec3 f=shade(s,v,l); float down=mix(smoothstep(-.15,.35,l.y),1.,B.w);
      if(max(f.x,max(f.y,f.z))>0. && dot(h.g,l)>0. && down>0.) lamp+=min(thr*f*B.rgb*down*W/wk/max(d2,.04)*vis(o,l,dl-A.w*1.8), vec3(bounce>0?2.5:8.)); } }
    vec4 w=rnd(); float nv=max(dot(s.n,v),.02); vec3 f0=mix(vec3(s.f0),s.c,s.metal); float fr=dot(F(f0,nv),vec3(.333)); 
    if(s.coat>0.){ float fc=.04+.96*pow(1.-nv,5.); if(rnd().y<fc){ rd=reflect(rd,s.n); if(dot(rd,h.g)<=0.) break; ro=o; sharp=true; if(++bounce>6) break; continue; } }
    float ps=s.metal>.5?1.:clamp(fr,.03,.6);
    if(w.z<ps){ float a=max(s.rough*s.rough,.003); float ct=sqrt((1.-w.x)/(1.+(a*a-1.)*w.x)), sn=sqrt(max(0.,1.-ct*ct)), ph=6.2831853*w.y; vec3 t,b; basis(s.n,t,b); vec3 m=normalize(t*sn*cos(ph)+b*sn*sin(ph)+s.n*ct); vec3 l=reflect(-v,m);
      if(dot(l,h.g)<=0.) break; float nl=max(dot(s.n,l),0.), vh=max(dot(v,m),1e-3), nh=max(dot(s.n,m),1e-3); thr*=F(f0,vh)*Vis(nl,nv,a)*4.*nl*vh/nh/ps; thr=min(thr,vec3(3.)); rd=l; ro=o; sharp=s.rough<=.09; }
    else { thr*=(1.-F(f0,nv))*(1.-s.metal)*s.c/(1.-ps); vec3 n=s.n; ro=o; if(s.leaf>0. && w.w<s.leaf*.5){ n=-n; ro=h.p-h.g*.0009; thr*=vec3(1.05,1.15,.7); } rd=cosDir(n,w.xy); if(s.leaf<=0. && dot(rd,h.g)<=0.) break; }
    if(++bounce>7) break;
    if(bounce>2){ float k=clamp(max(thr.x,max(thr.y,thr.z)),.05,.95); if(rnd().x>k) break; thr/=k; }
  }
  if(any(isnan(day))||any(isinf(day))) day=vec3(0); if(any(isnan(dusk))||any(isinf(dusk))) dusk=vec3(0); if(any(isnan(lamp))||any(isinf(lamp))) lamp=vec3(0);
  oDay=vec4(day,aDay); oDusk=vec4(dusk,aDusk); oLamp=vec4(lamp,1.); oAux=vec4(alb,near);
}`;

export class Tracer {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    this.gl = this.renderer.getContext();
    if (!this.gl.getExtension('EXT_float_blend') || !this.gl.getExtension('EXT_color_buffer_float')) throw new Error('needs float blending');
    this.renderer.autoClear = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
  }

  load({ pos, nrm, mats, sun, sunE, lamps = [], skyMul = 1 }) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 4));
    const bvh = new MeshBVH(geo, { maxLeafTris: 4, strategy: pos.length > 9e6 ? 0 : SAH, maxDepth: 60 });
    const bs = new MeshBVHUniformStruct(); bs.updateFrom(bvh);
    const nt = new FloatVertexAttributeTexture(); nt.overrideItemSize = 4; nt.updateFrom(geo.attributes.normal);
    const mt = new THREE.DataTexture(mats, 4, mats.length / 16, THREE.RGBAFormat, THREE.FloatType); mt.needsUpdate = true;
    const V = (a) => new THREE.Vector3(...a);
    const ld = new Float32Array(Math.max(1, lamps.length) * 8); lamps.forEach((l, i) => ld.set([...l.p, l.r, ...l.c, l.omni ? 1 : 0], i * 8));
    const lt = new THREE.DataTexture(ld, 2, ld.length / 8, THREE.RGBAFormat, THREE.FloatType); lt.needsUpdate = true;
    this.quad.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: FRAG,
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      uniforms: {
        bvh: { value: bs }, nrmTex: { value: nt }, matTex: { value: mt }, size: { value: new THREE.Vector2() }, origin: { value: new THREE.Vector2() }, full: { value: new THREE.Vector2() },
        camPos: { value: new THREE.Vector3() }, camF: { value: new THREE.Vector3() }, camR: { value: new THREE.Vector3() }, frame: { value: new THREE.Vector4() }, focus: { value: 1 }, pass: { value: 0 },
        sunDir: { value: V(sun).normalize() }, sunE: { value: V(sunE) }, nLamps: { value: lamps.length }, lampTex: { value: lt }, skyMul: { value: skyMul },
      },
    });
  }

  /* A level camera with a shifted lens, as architects' photographers use, so uprights stay upright. */
  camera({ pos, yaw = 0, focus, frame }) {
    const u = this.quad.material.uniforms;
    u.camPos.value.set(...pos); u.camF.value.set(-Math.sin(yaw), 0, -Math.cos(yaw)); u.camR.value.set(Math.cos(yaw), 0, -Math.sin(yaw));
    u.focus.value = focus; u.frame.value.set(...frame);
  }

  /* Small tiles, checked after every pass: one long job can make the graphics chip reset, which hits every open app. */
  async render({ w, h, spp, tile = 288, box, onTile }) {
    const { gl, renderer } = this, u = this.quad.material.uniforms;
    u.full.value.set(w, h);
    for (let y = 0; y < h; y += tile) for (let x = 0; x < w; x += tile) {
      const tw = Math.min(tile, w - x), th = Math.min(tile, h - y);
      if (box && (x >= box[2] || x + tw <= box[0] || y >= box[3] || y + th <= box[1])) continue;
      const rt = new THREE.WebGLRenderTarget(tw, th, { count: 4, type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
      renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear();
      u.origin.value.set(x, y);
      const probe = new Float32Array(4);
      for (let s = 0; s < spp; s++) {
        u.pass.value = s + 1; renderer.render(this.scene, this.cam);
        { gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, probe); await new Promise(r => setTimeout(r, 0)); renderer.setRenderTarget(rt); }
      }
      const out = new Float32Array(tw * th * 4 * 4);
      for (let k = 0; k < 4; k++) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + k); gl.readPixels(0, 0, tw, th, gl.RGBA, gl.FLOAT, out.subarray(k * tw * th * 4, (k + 1) * tw * th * 4)); }
      for (let i = 0; i < out.length; i++) out[i] /= spp;
      const err = gl.getError(); if (err) throw new Error('gl ' + err);
      await onTile({ x, y, w: tw, h: th, data: out });
      renderer.setRenderTarget(null); rt.dispose();
    }
  }
}
