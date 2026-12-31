// GLSL for the compositor. Coordinates: p is 0..1 with y pointing down, like the photos.
export const VERT = `#version 300 es
in vec2 a; out vec2 p; uniform float flip;
void main(){ p = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a.x, a.y*flip, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D; in vec2 p; out vec4 o;
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); } vec3 srgb(vec3 c){ return pow(max(c,0.), vec3(1./2.2)); }
float hash(vec2 q){ q = fract(q*vec2(123.34, 456.21)); q += dot(q, q+45.32); return fract(q.x*q.y); }
`;

// One photo or video frame, with depth parallax, blur-fill and "drawing" reveal.
export const PHOTO = HEAD + `
uniform sampler2D tex, dep, art;
uniform vec4 crop;      // centre xy, size zw, in image uv
uniform vec4 bgCrop;    // same, for the blurred fill
uniform vec4 fit;       // x>0: framed; zw = half size of the picture on screen
uniform vec3 par;       // parallax x, y and dolly
uniform vec4 dcrop;      // a living clip: where it sits in its photo, whose depth it borrows
uniform float hasDepth, artMix, blurAll, tint, W, H, bokeh, lodMax;
uniform vec3 tintCol;
float D(vec2 u){ return hasDepth > .5 ? texture(dep, clamp(u, 0., 1.)).r : 0.; }
vec4 pic(vec2 q){
  vec2 u = crop.xy + (q-.5)*crop.zw; float d = .5; vec2 v = u;
  if (hasDepth > .5) for (int i=0;i<9;i++){ d = mix(d, D(v), .6); v = u + (par.xy + (u-crop.xy)*par.z)*(d-.5); }
  v = 1. - abs(1. - abs(v));          // mirror at the edges instead of smearing
  vec3 c = texture(tex, v).rgb;
  if (bokeh > 0. && hasDepth > .5){   // soften what is far behind the subject
    float b = smoothstep(.5, .1, d)*bokeh;
    if (b > .02){ vec3 s = vec3(0.); float w = 0.;
      for (int i=0;i<18;i++){ float a = float(i)*2.39996, r = sqrt(float(i)+.5)/4.3*b*.022; vec2 k = v + vec2(cos(a), sin(a)*W/H)*r*crop.zw;
        float dk = D(k); float ww = dk < d+.12 ? 1. : .03; s += texture(tex, 1.-abs(1.-abs(k)), 1.).rgb*ww; w += ww; }
      c = mix(c, s/w, smoothstep(0., .3, b)); } }
  if (artMix > 0.){ vec3 k = texture(art, v).rgb; float n = v.x*.55 + v.y*.35 + .1*sin(v.y*19.) + .06*sin(v.x*31.+v.y*13.);
    c = mix(c, k, smoothstep(0., .12, artMix*1.3 - n)); }
  if (dcrop.z > 0.) return vec4(c, textureLod(dep, clamp(dcrop.xy+(v-.5)*dcrop.zw, 0., 1.), 2.5).r);
  return vec4(c, hasDepth > .5 ? clamp(d,.02,1.) : 0.);
}
vec3 soft(vec2 q){ vec2 u = bgCrop.xy + (q-.5)*bgCrop.zw; vec3 s = vec3(0.);
  for (int i=0;i<16;i++){ float a = float(i)*2.39996, r = sqrt(float(i)+.5)*.016; s += textureLod(tex, clamp(u+vec2(cos(a),sin(a))*r,0.,1.), lodMax-4.5).rgb; }
  return s/16.; }
void main(){
  vec4 c;
  if (blurAll > .5) c = vec4(soft(p), 0.);
  else if (fit.x > .5){
    vec2 q = (p-.5)/fit.zw*.5 + .5;
    vec2 px = (abs(p-.5) - fit.zw)*vec2(W,H); float r = W*.018;
    float sd = length(max(px+r, 0.)) + min(max(px.x+r, px.y+r), 0.) - r;
    vec3 bg = soft(p)*.72; vec2 ps = (abs(p-vec2(.5,.508)) - fit.zw)*vec2(W,H); float sh = length(max(ps, 0.)); bg *= 1. - .5*exp(-sh/(W*.03));
    c = sd < 1. ? pic(q) : vec4(bg, 0.); c = mix(vec4(bg,0.), c, clamp(.5-sd, 0., 1.));
  } else c = pic(p);
  c.rgb = mix(c.rgb, tintCol*(.25+.9*dot(c.rgb, vec3(.3,.59,.11))), tint);
  o = c;
}`;

// Blender plate: real render with a white print, multiplied by the photo through the mask.
export const SCENE = HEAD + `
uniform sampler2D plate0, plate1, s0, s1, s2;
uniform float mixP, horiz; uniform vec4 view;   // part of the plate shown
uniform mat3 h[4]; uniform vec4 cr[4]; uniform int n; uniform int refl; uniform vec4 par[3];
vec2 half_(vec2 u, float k){ return horiz > .5 ? vec2((clamp(u.x,.002,.998)+k)*.5, u.y) : vec2(u.x, (clamp(u.y,.002,.998)+k)*.5); }
vec3 P(vec2 u, float k){ return mix(texture(plate0, half_(u,k)).rgb, texture(plate1, half_(u,k)).rgb, mixP); }
vec3 ph(int i, vec2 q){ vec2 u = cr[i].xy + (q-.5)*cr[i].zw; return i==0 ? texture(s0,u).rgb : i==1 ? texture(s1,u).rgb : texture(s2,u).rgb; }
void main(){
  vec2 u = view.xy + p*view.zw; vec3 b = lin(P(u,0.)); float m = smoothstep(.04,.96,P(u,1.).r), raw = P(u,1.).r;
  for (int i=n-1;i>=0;i--){               // last card lies on top
    vec3 q = h[i]*vec3(u,1.); q.xy /= q.z;
    if (q.z != 0. && q.x > -.012 && q.x < 1.012 && q.y > -.012 && q.y < 1.012){
      vec3 c = lin(ph(i, clamp(q.xy,.001,.999))); b *= mix(vec3(1.), c*1.04, m); o = vec4(srgb(b), 0.); return; } }
  if (refl >= 0){ vec3 q = h[3]*vec3(u,1.); q.xy /= q.z;
    if (q.x > -.03 && q.x < 1.03 && q.y > -.03 && q.y < 1.03){ vec3 c = vec3(0.); for(int k=0;k<9;k++) c += lin(ph(0, clamp(q.xy+vec2(float(k%3)-1., float(k/3)-1.)*.012,.001,.999)));
      vec3 r9 = vec3(0.); for(int k=0;k<9;k++) r9 += lin(vec3(P(u+vec2(float(k%3)-1., float(k/3)-1.)*vec2(.006,.004),1.).r)); b = mix(b, max(b - r9/9.*(1.-c/9.), b*(.1+.9*c/9.)), smoothstep(0.,.02,r9.r/9.)); } }
  o = vec4(srgb(b), 0.);
}`;

// Transition, colour look, particles, light, grain and text.
export const FINAL = HEAD + `
uniform sampler2D A, B, T; uniform float t, k, W, H, hasText, shade, shadeY, fade, beat, seed, fxAmt;
uniform int tr, fx; uniform vec4 look1, look2; uniform vec3 pal[4]; uniform float glow, leak, grain, vig, bars;
const float PI = 3.14159265;
vec4 SA(vec2 u){ return textureLod(A, vec2(u.x, 1.-u.y), 0.); } vec4 SB(vec2 u){ return textureLod(B, vec2(u.x, 1.-u.y), 0.); }
// The two shots stand side by side in one place, .5 of a screen apart. Between them each goes on as its own soft reflection.
vec4 place(vec2 q, float j){
  if (q.x < 1.) return SA(q); if (q.x > 1.5) return SB(vec2(q.x-1.5, q.y));
  float p = (q.x-1.)*2., d = min(p, 1.-p)*2., l = 6.4*pow(smoothstep(0.,.16,d),.4), s = exp2(l)/W; vec2 o = vec2(j-.5, fract(j*7.13)-.5)*s*1.6*vec2(1.,W/H);
  vec4 a = textureLod(A, vec2(1.-(q.x-1.)*.22, 1.-q.y)+o, l), b = textureLod(B, vec2((1.5-q.x)*.22, 1.-q.y)+o, l); return mix(a, b, smoothstep(.05,.95,p)); }
// A camera in a room where both pictures hang (js/camera.js). Each picture goes on past its edge as soft colour that melts
// into the light of the room; near objects stand out from the wall, so they shift against the background as the camera passes.
uniform vec3 pB, c0, c1; uniform mat3 mB, r0, r1; uniform float thru, relA, relB;
vec4 wall(sampler2D S, vec3 ro, vec3 rd, float asp, float rel, float open, float soft, float halo, float j, out float dist){   // ro, rd in the space of the wall
  dist = -ro.z/rd.z; if (rd.z > -.02 || dist < .02) return vec4(0.);
  vec2 h = ro.xy + rd.xy*dist, sl = clamp(rd.xy/rd.z, vec2(-1.6), vec2(1.6)), g = h; float z = 0.;
  if (rel > .001) for (int i=0;i<5;i++){ vec2 q = clamp(vec2(g.x/asp, g.y)+.5, 0., 1.); z = mix(z, max(textureLod(S, q, 3.).a-.35, 0.)*rel, .6); g = h + sl*z; }
  vec2 q = vec2(g.x/asp, g.y)+.5, out2 = max(abs(q-.5)-.5, 0.)*vec2(asp, 1.); float d = length(out2);
  float l = max(6.4*pow(smoothstep(0., .07, d), .35), soft); vec2 e2 = clamp(q, 0., 1.); q = e2-(q-e2)*.22;   // past the edge: its colours only, never a mirrored face
  q += (vec2(j, fract(j*7.13))-.5)*exp2(l)/W*1.7*vec2(1.,W/H)*step(1e-4, d); q = 1.-abs(1.-abs(q)); vec4 c = textureLod(S, q, l);
  float a = d > 0. ? (1.-smoothstep(.0, .55, d))*mix(1., halo, smoothstep(0., .02, d)) : 1.; if (open > 0.) a *= smoothstep(open-.45, open, length(h/vec2(max(asp,.7),1.))*1.15);
  return vec4(c.rgb, a);
}
// the other pictures of the event hang further away, softly out of focus
uniform sampler2D E0, E1, E2; uniform vec3 pE[7], aE; uniform mat3 mE[7]; uniform float nE;
vec3 gallery(vec3 c, vec3 ro, vec3 rd){
  for (int i=0;i<7;i++){ int n = int(mod(float(i), max(nE,1.))); float asp = n==0 ? aE.x : n==1 ? aE.y : aE.z; vec3 o3 = (ro-pE[i])*mE[i], d3 = rd*mE[i]; float t0 = -o3.z/d3.z; if (nE < .5 || t0 < .1 || d3.z > -.02) continue;
    vec2 h = o3.xy + d3.xy*t0, m = abs(h)-vec2(asp,1.)*.5; float a = smoothstep(.05, -.05, max(m.x,m.y)); if (a <= 0.) continue; vec2 q = vec2(h.x/asp, -h.y)+.5;
    vec3 x = n==0 ? texture(E0, q, 1.6).rgb : n==1 ? texture(E1, q, 1.6).rgb : texture(E2, q, 1.6).rgb; c = mix(c, x*.72+c*.12, a*.9); }
  return c; }
vec3 room(vec3 rd, float e){      // the light around: both pictures, far out of focus
  vec2 q = vec2(.5+.33*atan(rd.x, -rd.z), .5+rd.y*.45); q = 1.-abs(1.-abs(q)); vec3 c = mix(textureLod(A, q, 7.).rgb, textureLod(B, q, 7.).rgb, smoothstep(.2,.8,e)); return c*(.62+.3*q.y); }
vec3 orbs(vec3 ro, mat3 R, vec2 s, float e){      // lights hanging in the room, large and soft when they are close
  vec3 c = vec3(0.); for (int i=0;i<30;i++){ float n = float(i), a = hash(vec2(n,1.7)), b = hash(vec2(n,5.1)), d = hash(vec2(n,9.3)); vec3 q = mix(vec3(0.), pB, a*1.3-.15) + (vec3(b, d, hash(vec2(n,3.9)))-.5)*vec3(3.4,2.8,3.) - ro;
    vec3 v = q*R; float z = -v.z; if (z < .12) continue; vec2 m = v.xy/z*1.25; float r = (.008+.05*a*a*b)/z + .05*abs(1./z-.75), g = length(m-s); float f = smoothstep(r, r*.72, g)*(.55+.45*smoothstep(r*.5, r, g));
    c += mix(vec3(1.,.74,.42), pal[int(floor(d*3.99))], .35)*f*min(.9, .0009/(r*r)+.1)*smoothstep(.12,.4,z); } return c; }
vec4 flight(vec2 u){
  float asp = W/H, e = k*k*(3.-2.*k), on = smoothstep(0.,.16,k)*smoothstep(1.,.84,k), j0 = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); vec2 s = (u-.5)*vec2(asp,-1.); vec3 sum = vec3(0.);
  float far = distance(c0, vec3(0.,0.,1.25)), open = thru*smoothstep(.35, 1.35, 1.25-c0.z)*2.1; mat3 iB = transpose(mB);
  for (int i=0;i<10;i++){ float f = (float(i)+j0)/10.; vec3 ro = mix(c0,c1,f); mat3 R = mat3(mix(r0[0],r1[0],f), mix(r0[1],r1[1],f), mix(r0[2],r1[2],f)); vec3 rd = R*vec3(s, -1.25); rd /= length(rd);
    float da, db; vec4 a = wall(A, ro, rd, asp, relA*on, open, 1.8*smoothstep(.35,.75,k), 1.-smoothstep(.3,.62,k), fract(j0+float(i)*.618), da), b = wall(B, iB*(ro-pB), iB*rd, asp, relB*on, 0., 1.8*smoothstep(.65,.3,k), smoothstep(.25,.6,k), fract(j0+float(i)*.382), db);
    vec3 c = gallery(room(rd, e), ro, rd); if (da > db) c = mix(mix(c, a.rgb, a.a), b.rgb, b.a); else c = mix(mix(c, b.rgb, b.a), a.rgb, a.a); sum += c; }
  sum /= 10.; mat3 Rm = mat3(mix(r0[0],r1[0],.5), mix(r0[1],r1[1],.5), mix(r0[2],r1[2],.5)); sum = 1.-(1.-clamp(sum,0.,1.))*(1.-clamp(orbs(mix(c0,c1,.5), Rm, s, e)*on*.8,0.,1.));
  return vec4(sum, 0.); }
vec4 scene(vec2 u){
  if (k >= 1. || tr == 0) return SB(u);
  if (tr == 9) return flight(u);
  float e = k*k*(3.-2.*k); vec2 c = u-.5;
  if (tr == 1) return mix(SA(u), SB(u), e);                                              // dissolve
  if (tr == 2){ vec4 x = k<.5 ? SA(.5+c*(1.-k*.12)) : SB(.5+c*(1.06-.06*e)); float f = pow(1.-abs(k*2.-1.),1.6); x.rgb = mix(x.rgb, vec3(1.,.96,.9), f*.92); return x; }
  if (tr == 3){      // push through: the old picture grows, the new one settles in
    vec4 q = vec4(0.); float z = sin(PI*k)*.2, j0 = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))), m = smoothstep(.3,.7,k);
    for (int i=0;i<12;i++){ vec2 a = c*(1.-(float(i)+j0)/12.*z); vec2 v = abs(mod(.5+a*(1.28-e*.28)+1., 2.)-1.); q += mix(SA(.5+a*(1.-e*.4)), SB(v), m); } return q/12.; }
  if (tr == 4){ vec4 s = vec4(0.); float sp = sin(PI*k)*.16; for(int i=0;i<10;i++){ float x = u.x - e + (float(i)/9.-.5)*sp; s += x < 0. ? SB(vec2(fract(x+1.),u.y)) : SA(vec2(fract(x),u.y)); } return s/10.; }   // moves right to left feel for Hebrew
  if (tr == 5){ float a = u.x*.8+u.y*.35, e2 = e*1.5-.2, m = smoothstep(e2-.16, e2, a); vec4 x = mix(SB(u), SA(u), m); float g = exp(-pow((a-e2+.08)*7.,2.)); x.rgb += vec3(1.,.62,.28)*g*.75; return x; }
  if (tr == 6){ vec4 a = SA(u), b = SB(u); float d = b.a > 0. ? b.a : 1.-length(c); float m = smoothstep(1.-e*1.35, 1.-e*1.35+.3, d); return mix(a, b, m); }                                       // the subject arrives first
  if (tr == 7){ float r = length(c*vec2(W/H,1.)), R = e*(length(vec2(W/H,1.))*.5+.05); float m = smoothstep(R, R-.03, r); vec4 x = mix(SA(u), SB(u), m); x.rgb += pal[0]*exp(-pow((r-R)*45.,2.))*.8*step(.001,k); return x; }
  if (tr == 8){      // the camera travels on to the next shot, and both keep moving on the way
    float x = k*k*k*(k*(k*6.-15.)+10.)*1.5, v = k*k*(1.-k)*(1.-k)*.7, j0 = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))); vec4 s = vec4(0.);
    for (int i=0;i<14;i++) s += place(vec2(u.x + x + ((float(i)+j0)/14.-.5)*v, u.y), fract(j0+float(i)*.618)); return s/14.; }
  return mix(SA(u), SB(u), e);
}
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float heart(vec2 q){ q.y = -q.y; q.y += .25; q.x = abs(q.x); if (q.x+q.y > 1.) return sqrt(dot(q-vec2(.25,.75),q-vec2(.25,.75)))-.3535; vec2 a=q-vec2(0.,1.), b=q-.5*max(q.x+q.y,0.); return sqrt(min(dot(a,a),dot(b,b)))*sign(q.x-q.y); }
vec3 particles(vec3 c, vec2 u, float d){
  vec2 w = vec2(u.x*W/H, u.y)*(H > W ? 1. : 1.25);
  for (int L=0; L<3; L++){
    float l = float(L), sc = fx==5||fx==7 ? 4.-l*1.1 : 9.-l*2.6, z = L==0 ? .3 : L==1 ? .62 : 2.;
    float occ = 1.-smoothstep(z-.06, z+.06, d); if (occ <= 0.) continue;
    float sp = fx==3 ? -.10 : fx==4 ? -.025 : fx==5 ? -.012 : fx==6 ? .09 : fx==7 ? 0. : fx==1 ? .30 : .13;
    vec2 q = w*sc; q.y -= t*sp*sc*(1.+l*.35); q.x += seed+l*7.3 + (fx==6||fx==2 ? sin(t*.7+q.y*.6)*.35 : 0.);
    vec2 id = floor(q), f = fract(q)-.5; float r1 = hash(id+l*17.+seed), r2 = hash(id*1.7+3.1+l), r3 = hash(id.yx+9.2+l);
    float dens = (L==2 && (fx==1||fx==3) ? .55 : 1.)*(fx==4 ? .75 : fx==1 ? .62 : fx==5||fx==7 ? .7 : .42); if (r1 > dens*fxAmt) continue;
    f -= (vec2(r2,r3)-.5)*.5; float a = 0.; vec3 col = pal[int(floor(r2*3.99))]; float px = sc/H*1.5;
    if (fx==1){ f = rot(r2*6.28+t*(r3-.5)*5.)*f; float fl = cos(t*(3.+r3*5.)+r1*20.); vec2 b = abs(f)-vec2(.12,.075*abs(fl)+.004); a = smoothstep(px,-px,max(b.x,b.y)); col *= .72+.45*abs(fl); }
    else if (fx==2){ f = rot(r2*6.28+t*(r3-.5)*1.6)*f; f.y /= .35+.65*abs(cos(t*1.2+r1*9.)); float s = length(f*vec2(1.,1.45)-vec2(0.,.35*f.x*f.x*8.)) - .13; a = smoothstep(.03,-.03,s)*.95; col = mix(pal[1]*vec3(1.,.8,.83), pal[2], r3*.6)*(.96+.14*f.y/.13); }
    else if (fx==3){ f = rot((r3-.5)*.7+sin(t+r1*9.)*.15)*f; float s = heart(f/(.17+.1*r2)); a = smoothstep(.06,-.06,s)*.88; col = mix(pal[0], pal[1], r3); }
    else if (fx==4){ float tw = pow(.5+.5*sin(t*(2.+r3*4.)+r1*40.),3.); float g = length(f); a = (exp(-g*g*900.)+.25*exp(-g*g*120.)+.5*exp(-abs(f.x)*70.-abs(f.y)*9.)+.5*exp(-abs(f.y)*70.-abs(f.x)*9.))*tw; c += vec3(1.,.8,.45)*a*occ*1.1; continue; }
    else if (fx==5){ float R = .16+.2*r2, g = length(f); a = smoothstep(R,R-.04,g)*(.5+.5*smoothstep(R*.6,R,g))*.16*(.6+.4*sin(t*.8+r1*20.)); c += mix(pal[0],vec3(1.,.85,.6),.55)*a*occ*1.5; continue; }
    else if (fx==6){ float R = .05+.06*r2; a = smoothstep(R,0.,length(f))*.9; col = vec3(1.); }
    else if (fx==7){ float g = length(f), tw = .5+.5*sin(t*(1.+r3*2.)+r1*30.); c += pal[int(floor(r3*3.99))]*(exp(-g*g*26.)*.18+exp(-g*g*1100.)*.9)*tw*occ; continue; }
    c = mix(c, col, a*occ);
  }
  return c;
}
void main(){
  vec2 u = .5+(p-.5)*(1.-.016*beat); vec4 s = scene(u); vec3 c = s.rgb;
  if (glow > 0.){ vec3 g = vec3(0.); vec2 v = vec2(u.x,1.-u.y); for(int i=0;i<8;i++){ float a=float(i)*2.39996, r=sqrt(float(i)+.5)*.011; g += textureLod(B, v+vec2(cos(a),sin(a)*W/H)*r, 4.).rgb; } g/=8.; c = 1.-(1.-c)*(1.-max(g-.42,0.)*glow*1.25); }
  // look1: temperature, tint, contrast, saturation; look2: lift, gamma, split warm/cool, bw
  c *= vec3(1.+look1.x*.12, 1.+look1.y*.06, 1.-look1.x*.14); c = pow(max(c,0.), vec3(look2.y));
  float y = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(y), c, look1.w);
  c = mix(c, c*c*(3.-2.*c), look1.z); c += vec3(.02,.05,.09)*look2.z*(1.-y)*(1.-y)*1.4 + vec3(.09,.035,-.05)*look2.z*y; c = look2.x + c*(1.-look2.x);
  if (leak > 0.){ float a = sin(t*.31)*.5+.5; vec2 q = p-vec2(1.05-a*.25,.12+.3*sin(t*.23)); c += vec3(1.,.45,.16)*exp(-dot(q,q)*3.2)*leak*(.65+.35*sin(t*.9)); }
  if (fx > 0) c = particles(c, u, k < 1. ? 0. : s.a);
  c *= 1.-vig*smoothstep(.38,.95,length((p-.5)*vec2(min(W/H,1.)+.12,1.)));
  if (shade > 0.) c *= 1.-shade*exp(-pow((p.y-shadeY)*4.2,2.));
  if (hasText > .5){ vec4 x = texture(T, p); c = c*(1.-x.a) + x.rgb; }
  if (bars > 0.) c *= step(bars, p.y)*step(p.y, 1.-bars);
  c += (hash(p*vec2(W,H)*.37+fract(t*7.13)*31.)-.5)*grain;
  o = vec4(clamp(c,0.,1.)*fade, 1.);
}`;
