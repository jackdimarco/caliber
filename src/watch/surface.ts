import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three'
import {
  finishMap,
  reflectances,
  depthSpan,
  depthMap,
  depthTransform,
  keyTransform,
  keyDepth,
  keyStrength,
  localLight,
} from './occlusion.ts'
import { solidMaterials } from './geometry.ts'
import { outlineMetric, profiles } from './outline.ts'
import { dialFamily, dialFinish, finishes } from './dial-finish.ts'
import type { Design, Outline } from '../design.ts'

function grainTexture() {
  let seed = 316
  const bytes = new Uint8Array(512 * 512)
  for (let i = 0; i < bytes.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    bytes[i] = seed >>> 24
  }
  const texture = new DataTexture(bytes, 512, 512, RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export const rig = { value: new Vector3(0, 1.09, 0.29) }
export const bounce = { value: new Vector3(1, 1, 1) }
const grain = grainTexture()
export const lift = { value: 0 }
const vertexShader = `
#ifdef STRAP
attribute vec4 pattern;
varying vec4 layoutUV;
#endif
varying vec3 p, eye, n, right, up, point;
varying vec2 st;
varying vec3 sunPoint;
uniform mat4 keyTransform;
uniform mat4 depthTransform;
void main(){
  #ifdef STRAP
    layoutUV = pattern;
  #endif
  p = position;
  st = uv;
  sunPoint = .5+.5*(keyTransform*modelMatrix*vec4(position,1.)).xyz;
  point = .5 + .5 * (depthTransform * modelMatrix * vec4(position,1.)).xyz;
  vec4 view = modelViewMatrix * vec4(position, 1.);
  eye = -view.xyz;
  n = normalMatrix * normal;
  right = modelViewMatrix[0].xyz;
  up = modelViewMatrix[1].xyz;
  gl_Position = projectionMatrix * view;
}`

const prelude = `
varying vec3 p, eye, n, right, up, point;
varying vec2 st;
varying vec3 sunPoint;
uniform mat4 keyTransform;
uniform mat4 depthTransform;
uniform vec3 rig;
uniform vec3 bounce;
vec3 orbitLight(vec3 d,float a){
  float s=sin(a),c=cos(a);
  return vec3(mat2(c,s,-s,c)*d.xy,d.z);
}
vec3 keyRay(vec3 v){return orbitLight(v,rig.x);}
vec3 roomRay(vec3 v){return orbitLight(v,-rig.x);}
float lampPosition(){
  return smoothstep(-17.,13.,dot(-eye.xy,normalize(keyRay(vec3(-.65,.75,0.)).xy)));
}
float illuminance(float spot){return mix(mix(.52,1.16,spot),1.,rig.z);}
uniform vec3 tint;
uniform float lift;
uniform sampler2D depthMap;
uniform vec2 depthSpan;
uniform highp sampler2DShadow keyDepth;
uniform float keyStrength;
uniform bool localLight;
vec2 samplingAxis(){
  float angle=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  return vec2(cos(angle),sin(angle));
}
float visibility(float scale,int samples){
  float strength=localLight?1.-smoothstep(.405,.478,max(abs(sunPoint.x-.5),abs(sunPoint.y-.5))):keyStrength*(1.-smoothstep(.0,.48,lift))*(1.-smoothstep(17.1,22.4,length((point.xy-.5)*depthSpan)));
  if(strength<=.001||max(abs(sunPoint.x-.5),abs(sunPoint.y-.5))>.478)return 1.;
  vec3 normal=(keyTransform*vec4(normalize(n),0.)).xyz*vec3(21.,21.,70.);
  vec2 gradient=-normal.xy*sign(normal.z)/max(abs(normal.z),.28);
  float bias=.017+.015*length(gradient);
  if(localLight) scale=.94+.85*scale;
  float total=0.;
  vec2 direction=samplingAxis();
  for(int i=0;i<samples;i++){
    vec2 delta=direction*(.012+.226*(float(i)+.5)/float(samples))*scale;
    vec3 pos=sunPoint+vec3(delta/42.,(dot(delta,gradient)-bias)/140.);
    total+=textureGrad(keyDepth,pos,vec2(0.),vec2(0.));
    direction=mat2(-.7374,.6755,-.6755,-.7374)*direction;
  }
  return 1.-strength*.454*(1.-total/float(samples));
}
float contact(){
  if(max(abs(point.x-.5),abs(point.y-.5))>.48 || abs(point.z-.5)>.5) return 1.;
  vec2 offset=samplingAxis();
  float amount=0.;
  vec3 viewNormal=(depthTransform*vec4(normalize(n),0.)).xyz*vec3(depthSpan,140.);
  vec2 gradient=-viewNormal.xy*viewNormal.z/max(.325,viewNormal.z*viewNormal.z);
  float outside=localLight?0.:smoothstep(16.94,18.71,length((point.xy-.5)*depthSpan));
  float grazing=1.-smoothstep(.07,.65,abs(viewNormal.z));
  float angle=.294*outside+mix(.36,.147,max(grazing,outside))*offset.x;
  offset=vec2(cos(angle),sin(angle));
  for(int i=0;i<28;i++){
    float u=(float(i)+.5)/28.;
    float radius=.021+1.52*u*u;
    vec2 delta = (offset+vec2(-.32,.4))*radius;
    float z = (point.z-textureLod(depthMap,point.xy+delta/depthSpan,0.).r)*140.;
    z+=dot(gradient,delta)*.85;
    float weight=(1.-outside*.36*smoothstep(.66,2.75,z))*(1.24-.5*u);
    float occluded=smoothstep(.022+.116*radius,.073+.64*radius,z);
    if(localLight) weight*=1.-smoothstep(1.6,4.9,z);
    amount+=weight*occluded*(1.-lift*smoothstep(.84,5.4,z));
    offset=mat2(-.7374,.6755,-.6755,-.7374)*offset;
  }
  float strength = 1.-smoothstep(.405,.48,max(abs(point.x-.5),abs(point.y-.5)));
  amount*=20./28.;
  float ambient=exp(-amount*(.133+.017*outside-.024*keyStrength));
  float edgeShadow=mix(.59,.724,outside);
  ambient=mix(ambient,mix(edgeShadow,.91,lift),.72*grazing);
  ambient=mix(.88,ambient,keyStrength);
  return mix(1.,ambient*visibility(1.+.059*amount,16),strength);
}
uniform sampler2D grain;
float noiseAt(vec2 q){
  return texture2D(grain, q).r - .5;
}
float band(float x, float center, float size, float blur) {
  return 1. - smoothstep(size - blur, size + blur, abs(x - center));
}
float sq(float x) { return x*x; }
`

const exposure = `
#undef main
void main(){
paintSurface();
float spot=lampPosition();
float exposure=illuminance(spot);
vec3 grade=mix(vec3(.991,.996,1.008),vec3(1.02,1.,.968),spot);
gl_FragColor.rgb*=mix(grade,vec3(1.01,1.,.982),rig.z)*exposure*rig.y;
gl_FragColor.rgb=min(gl_FragColor.rgb,vec3(.84))+.16*(1.-exp(-max(gl_FragColor.rgb-.84,vec3(0.))*6.25));
}
`
function surface(fragment: string, tint: number[], style = 0, optical = false) {
  const uniforms = {
    rig,
    bounce,
    tint: { value: new Vector3().fromArray(tint) },
    grain: { value: grain },
    finishMap,
    depthMap,
    depthSpan: { value: depthSpan },
    depthTransform,
    keyTransform,
    keyDepth,
    keyStrength,
    localLight,
    lift,
    style: { value: style },
  }
  const mat = new ShaderMaterial({
    vertexShader,
    fragmentShader: prelude + (optical ? fragment : '#define main paintSurface\n' + fragment + exposure),
    side: DoubleSide,
    uniforms,
  })
  reflectances.set(mat, uniforms.tint.value)
  return { mat, uniforms }
}

const reflections = `
float softbox(vec3 ray,float roughness){
  vec3 r=roomRay(ray);
  vec3 toLight=normalize(vec3(-.79,.592,.566));
  vec3 across=normalize(vec3(.592,.79,0.));
  vec3 along=cross(toLight,across);
  float facing=dot(r,toLight);
  vec2 card=vec2(dot(r,along),dot(r,across))/max(.24,facing);
  float aa=roughness+min(.19,length(fwidth(r))*.56);
  float end=band(card.y,.035,.663,.092+aa);
  vec2 q=abs(card-vec2(.012,.035))-vec2(.246,.564);
  float edge=length(max(q,0.))+min(max(q.x,q.y),0.);
  float fabric=1.-smoothstep(.052-aa,.119+aa,edge);
  float cut=card.x+.077*card.y;
  float source=band(cut,.023,.307,.043+aa);
  float diffuser=.428+.572*smoothstep(-.31,.33,cut+.075*card.y);
  float seam=band(cut,.286,.011,.012+aa)+.33*band(cut,.236,.013,.018+aa);
  float strip=band(cut,.402,.028,.021+aa)+.33*band(cut,-.369,.014,.013+aa);
  return smoothstep(.22,.66,facing)*end*(source*diffuser*(.45+.55*fabric)+(.288*seam+.69*strip)/(1.+aa*13.));
}
float studioWalls(vec3 q, float blur) {
  float a=atan(q.x,q.z);
  float b=q.y;
  float room=.104+.1*smoothstep(-.46,.81,b);
  room+=.285*smoothstep(.05,.94,-b);
  float strip=band(a,-.77,.48,.037+blur);
  float soft=band(a,.6,.295,.031+blur)*smoothstep(-.96,-.52,b+blur);
  float window=band(b,.68,.21,.057+blur)*band(a,-1.11,1.45,.06+blur);
  float kick=band(b,-.77,.102,.018+blur);
  window*=.4+.59*smoothstep(.5,.86,b-.065*a);
  strip*=1.-.51*smoothstep(.37,.61,b);
  float v=room+strip*(.54+.41*smoothstep(-1.26,-.3,a))+soft*(.8+.2*b)+window;
  v+=.91*band(a,1.92,.382,.064+blur)+.8*band(a,-2.37,.27,.036+blur);
  v+=.52*band(abs(a),3.14,.285,.086+blur);
  v+=.62*kick;
  v*=1.-.67*band(b,-.31,.16,.044+blur*.6);
  v*=1.-.77*band(a,-.96,.057,.015+blur);
  v+=(.92*band(a,.19,.018,.01+blur)+.73*band(b,-.43,.018,.01+blur))/(1.+blur*19.);
  v+=.78*band(a,-1.44,.093,.028+blur);
  float day=1.068*v/pow(1.+pow(v,4.),.25);
  float dark=.038+.25*day+.42*pow(day,4.);
  float streak=.93*band(a,-.67,.12,.052+blur)+.58*band(b,.6,.064,.043+blur);
  streak+=.86*band(a,1.80,.084,.038+blur)+.78*band(b,-.67,.044,.033+blur);
  streak+=.65*band(a,.38,.055,.034+blur)+.39*band(a,-1.41,.06,.033+blur);
  dark+=streak/(1.+4.*blur);
  float scrim=.84+.16*smoothstep(-.73,.62,b+.19*q.x);
  float key=.21*band(a,-.48,.33,.34+blur)*smoothstep(-.66,.41,b);
  return mix(dark,day,rig.z)*scrim+key;
}
float studioPanel(vec3 q, float blur) {
  vec2 uv=mat2(.96,.28,-.28,.96)*q.xz/abs(q.y);
  float box=band(uv.x,-.084,.257,.094+blur)*band(uv.y,.025,.52,.138+blur);
  float feather=smoothstep(-.43,.38,uv.y-.3*uv.x);
  float bounceLight=.118+.143*rig.z+.072*feather;
  if(q.y<0.) return bounceLight+.28*box;
  return bounceLight+(.54+.31*feather)*box;
}
float room(vec3 r,float blur){
  r=roomRay(r);
  vec3 q=vec3(.937*r.x+.349*r.y,.937*r.y-.349*r.x,r.z);
  float vertical=smoothstep(.58,.853,abs(q.y));
  float wallBlur=blur+.155*smoothstep(.36,.82,abs(q.y));
  float walls=vertical<1.?studioWalls(q,wallBlur):0.;
  float panel=vertical>0.?studioPanel(q,blur):0.;
  return mix(walls,panel,vertical);
}
float studio(vec3 r,float blur){
  float footprint=min(.72,.54*length(fwidth(r)));
  float luma=room(r,sqrt(blur*blur+footprint*footprint));
  return mix(luma,.475+.09*rig.z,smoothstep(.19,.76,footprint)*.81);
}
`

const secondaryLight = `
uniform highp sampler2D finishMap;
vec3 decodeFinish(ivec2 pixel,out vec3 dir){
  vec4 sampleData=texelFetch(finishMap,pixel,0);
  vec2 a=sampleData.xy*2.-1.;
  float r2=dot(a,a);
  dir=vec3(2.*a,1.-r2)/(1.+r2);
  vec2 code=floor(sampleData.zw*255.+.5);
  return vec3(floor(code.x/8.),mod(code.x,8.)*8.+floor(code.y/32.),mod(code.y,32.))*1.29/vec3(31.,63.,31.);
}
vec3 bilinear(vec3 a,vec3 b,vec3 c,vec3 d,vec2 f){
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
vec3 returnLight(vec2 uv,vec3 ray,vec3 scale){
  vec2 center=uv*vec2(textureSize(finishMap,0))-.5;
  ivec2 pixel=ivec2(floor(center));
  vec2 f=fract(center);
  vec3 a,b,c,d;
  vec3 paint=bilinear(decodeFinish(pixel,a),decodeFinish(pixel+ivec2(1,0),b),
                      decodeFinish(pixel+ivec2(0,1),c),decodeFinish(pixel+ivec2(1,1),d),f);
  vec3 dir=bilinear(a,b,c,d,f);
  vec3 N=normalize(transpose(mat3(depthTransform))*((dir+vec3(0.,0.,.0001))*scale));
  float facing=smoothstep(-.07,.49,-dot(ray,N));
  float lighting=room(reflect(ray,N),.24);
  float fill=.26+.18*dot(N,keyRay(normalize(vec3(-.56,.43,.66))));
  return paint*mix(.296+.073*rig.z,.42*fill+.598*lighting,facing);
}
vec3 reflectedMetal(vec3 incoming,vec3 paint,vec3 ray,vec3 normal,float rough){
  if(lift>=.24||max(abs(point.x-.5),abs(point.y-.5))>.445||abs(point.z-.5)>.5)return incoming;
  vec3 scale=vec3(depthSpan,-140.);
  vec3 stepRay=.5*mat3(depthTransform)*ray;
  vec3 bias=.5*mat3(depthTransform)*normal*.026;
  vec3 origin=point+bias;
  float weight=.0;
  float clearance=.0;
  vec2 surfaceUV=point.xy;
  for(int i=0;i<10;i++){
    float distance=.027+.03*float(i*i);
    vec3 hit=origin+distance*stepRay;
    float dz=(hit.z-textureLod(depthMap,hit.xy,0.).r)*140.;
    float overlap=smoothstep(.006,.096,dz)*(1.-smoothstep(.59,1.71,dz));
    float confidence=clearance*overlap*(1.-smoothstep(.17,2.69,distance));
    if(confidence>weight){
      surfaceUV=hit.xy;
      weight=confidence;
    }
    clearance=max(clearance,1.-smoothstep(-.015,.022,dz));
  }
  if(weight<=.001)return incoming;
  vec3 other=returnLight(surfaceUV,ray,scale);
  float fade=1.-smoothstep(.393,.445,max(abs(point.x-.5),abs(point.y-.5)));
  float attached=1.-smoothstep(.0,.24,lift);
  float grazing=pow(1.-abs(dot(normalize(eye),normal)),3.);
  float strength=weight*fade*attached*keyStrength*(.753-.745*rough)*(.93+.23*grazing);
  return mix(incoming,other*paint+.077*incoming,strength);
}
`

const stone =
  reflections +
  `
uniform float style;
void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(eye);
  if(style==1. && p.z>.274){
    vec2 xy=p.xy/.548;
    float slope=(.092+.224*pow(length(xy),6.))/.548;
    N=normalize(cross(right,up)+slope*(xy.x*right+xy.y*up));
  }
  vec3 R=reflect(-V,N);
  vec3 localX=normalize(right), localY=normalize(up);
  vec3 axis=normalize(cross(localX,localY));
  vec3 key=keyRay(normalize(vec3(-.59,.64,.66)));
  vec3 H=normalize(V+key);
  vec2 incident=vec2(dot(H,localX),dot(H,localY));
  vec2 radial=normalize(p.xy+vec2(.0001));
  float incidence=clamp(abs(dot(N,V)),0.,1.);
  float fresnel=.074+.926*pow(1.-incidence,4.);
  float rim=abs(dot(N,axis));
  float facing=dot(normalize(incident+.0001),radial);
  float backlight=pow(max(0.,.5-.5*facing),1.69);
  float radius=length(p.xy);
  float pupil=style==0.?1.-smoothstep(.146,.29,radius):0.;
  if(style==1.)backlight=mix(.425,backlight,smoothstep(.01,.32,radius));
  float edge=smoothstep(.49,.634,radius);
  float shine=studio(R,.014);
  float focus=band(radius,.454+.055*facing,.034,.049);
  vec3 red=mix(vec3(.131,.006,.032),vec3(.926,.011,.196),backlight);
  red*=.76+.24*rim;
  red+=vec3(.418,.054,.137)*(focus*backlight+.49*pow(1.-rim,2.));
  red*=1.-.56*pupil-.38*edge;
  vec3 color=mix(red,vec3(shine),fresnel);
  float window=pow(max(0.,dot(N,H)),style==1.?302.:160.);
  vec3 reflected=roomRay(R);
  float streak=band(reflected.x,-.41,.041,.024)*smoothstep(.06,.63,reflected.y);
  float reflection=band(dot(R,keyRay(normalize(vec3(-.77,.53,.46)))),.92,.016,.011);
  float fire=pow(max(0.,dot(reflected,normalize(vec3(.37,-.63,.68)))),197.);
  float tableLight=softbox(R,.022);
  vec3 refracted=refract(-V,N,.57);
  float internal=pow(clamp(dot(reflect(refracted,axis),key),0.,1.),12.);
  float girdle=band(radius,.47-.072*facing,.022,.024+fwidth(radius));
  color+=vec3(.32,.015,.086)*internal*(1.-edge)*(1.-pupil);
  color+=vec3(.89,.73,.81)*(.31*tableLight+.14*girdle*(.3+.7*backlight));
  if(style==2.){
    vec2 trace=vec2(dot(refracted,localX),dot(refracted,localY));
    vec2 site=p.xy+trace*.266;
    float depth=dot(site,normalize(vec2(.61,1.)*sign(p.x+.0001)))+.678*p.z;
    float ray=.5+.5*cos(depth*11.37-.71);
    float facet=smoothstep(.06,.97,ray)*(.44+.56*rim);
    vec3 rubyBody=mix(vec3(.184,.004,.037),vec3(.694,.013,.121),.30*internal+.52*facet+.14*rim);
    color=mix(rubyBody,vec3(shine),fresnel);
    color+=vec3(.314,.009,.071)*pow(ray,7.)*rim;
    color+=vec3(.21,.054,.071)*softbox(R,.023)*facet;
    window*=.51;
    streak*=.25;
    reflection*=.23;
    fire*=.48;
    focus=0.;
  }
  if(style==1.){
    float table=1.-smoothstep(.04,.34,radius);
    color*=1.-.46*table;
    float glint=pow(max(0.,dot(reflected,normalize(vec3(-.48,.68,.68)))),725.);
    color+=glint*vec3(.94,.904,.925);
    float crown=band(radius,.476,.015,.028);
    color+=vec3(.57,.051,.202)*crown*backlight;
    streak*=.46;
  }
  color+=vec3(.989,.894,.959)*(.578*window+.36*streak+.228*reflection);
  color+=vec3(.968,.591,.686)*(.93*fire+.13*focus);
  gl_FragColor=vec4(color*(.34+.66*contact()),1.);
}`
export const ruby = surface(stone, [0.91, 0.018, 0.189]).mat
export const palletRuby = surface(stone, [0.811, 0.028, 0.16], 2).mat
export const capRuby = surface(stone, [0.79, 0.017, 0.177], 1).mat

const alloy =
  reflections +
  secondaryLight +
  `
uniform float style;
#ifdef CASE_METAL
uniform bool bracelet;
#endif
vec3 warmShade(vec3 paint,float value){
  float warmth=smoothstep(.12,.34,paint.r-paint.b);
  float peak=max(paint.r,max(paint.g,paint.b));
  float depth=1.+warmth*(1.05*(1.-smoothstep(.12,.92,value))-.06*smoothstep(.82,1.2,value));
  return peak*pow(max(paint,vec3(.001))/peak,vec3(depth));
}
void main(){
  vec3 N = normalize(n) * (gl_FrontFacing ? 1. : -1.);
  vec3 V = normalize(eye);
#ifdef MACHINED
  if(style==5.){
    N=normalize(N+.24*(p.x*normalize(right)+p.y*normalize(up)));
  }
#endif
#ifdef BLADE
  vec3 R = normalize(reflect(-V,N)-vec3(eye.xy*.0165,0.));
#else
  vec3 R = normalize(reflect(-V,N)-vec3(eye.xy*.0095,0.));
#endif
  vec3 L = keyRay(normalize(vec3(-.45,.65,.65)));
  float lambert = dot(N,L)*.5+.5;
  float radius = length(p.xy);
  float axial=abs(dot(N,normalize(cross(right,up))));
  float brush = 0.;
  float diffuse = 0.;
#ifndef BLADE
  if(style > .5 && style < 4.5){
    diffuse = .47;
    brush = noiseAt(vec2(radius*.24+p.z*.19, .09))*.17 + noiseAt(p.xy*.17+p.z*.3)*.09;
#ifdef CASE_METAL
    if(style==2.){
      vec2 uv=mix(vec2(p.z,p.x+p.y),p.xy,smoothstep(.56,.88,axial));
      if(bracelet)uv+=st;
      float hair=noiseAt(uv*vec2(.194,.0038))+.52*noiseAt(uv*vec2(.062,.0048));
      if(bracelet){
        float stroke=noiseAt(uv*vec2(.118,.0014)+.00024*uv.y);
        hair=.48*hair+.38*stroke+.24*noiseAt(uv*vec2(.241,.0028));
      }
      brush=.219*hair+.058*noiseAt(uv*.098);
      vec3 along=normalize(up-N*dot(N,up)+.0001);
      vec3 across=normalize(cross(N,along));
      vec3 H=normalize(V+L);
      float grainAxis=dot(H,along);
      float acrossAxis=dot(H,across);
      float lobe=exp(-sq(grainAxis*6.7)-sq(acrossAxis*2.07));
      float core=exp(-sq(grainAxis*14.2)-sq(acrossAxis*3.12));
      float reflected=exp(-sq(dot(normalize(V+keyRay(vec3(.72,-.43,.55))),along)*9.1));
      brush+=max(.0,dot(N,L))*(lobe*(.244+.185*hair)+core*(.21+.146*hair))+.046*reflected;
      if(bracelet)brush*=.89;
      diffuse=bracelet?.388:.423;
      R=normalize(R-along*dot(along,R)*.17+across*.035*hair);
    }
#elif defined(MACHINED)
    if(style==3.){
      float x=p.x+.16*p.y;
      float phase=x*.485;
      float line=fract(phase)-.5;
      float wave=.36*sq(line)+.007*sin(phase*4.43+p.y*.41);
      float cut=p.y-wave+.003*x;
      float travel=dot(roomRay(R),normalize(vec3(.82,-.26,.26)));
      vec3 across=normalize(right+.16*up);
      float trace=noiseAt(vec2(x*.005,cut*.184));
      float satin=noiseAt(vec2(x*.027,cut*.071));
      float sweep=cos(3.14159*line+travel*3.1);
      float tool=cut*84.+.6*satin;
      float cutLight=cos(tool)*(1.-smoothstep(1.,3.14,fwidth(tool)));
      float pass=sin(phase*6.283+2.6*travel);
      float edgeWidth=min(.149,fwidth(phase)*.53);
      brush=.171*trace+.108*satin+.056*noiseAt(p.xy*.126)+.036*cutLight;
      brush+=.146*sweep+.039*pass-.058;
      brush+=.067*band(line,-.457,.009,.015+edgeWidth)-.118*smoothstep(.433-edgeWidth,.503,abs(line));
      R=normalize(R+across*(.71*line+.117*trace+.045*satin));
      brush+=.056*band(line,-.413,.017,.062+edgeWidth)*(.34+.66*travel);
      diffuse=.43;
    }
    if(style==4.){
      vec2 cell=p.xy*vec2(.811,1.026);
      vec2 q=vec2(.0);
      for(int i=-1;i<=1;i++){
        float row=floor(cell.y)+float(i);
        float shift=.5*mod(row,2.);
        float col=floor(cell.x+shift-.5)-shift;
        for(int j=0;j<=1;j++){
          vec2 center=vec2(col+.5+float(j),row+.5);
          vec2 error=.017*vec2(sin(dot(center,vec2(15.7,4.2))),cos(dot(center,vec2(11.,8.1))));
          vec2 v=(cell-center)*vec2(1.,.79)+error;
          if(dot(v,v)<.709*.709)q=v;
        }
      }
      float dist=length(q);
      vec2 axis=q/max(.0001,dist);
      vec2 lamp=normalize(vec2(dot(V+L,right),dot(V+L,up))+.0001);
      float lobe=abs(dot(axis,lamp));
      float hair=noiseAt(vec2(dist*.176,.427))+.49*noiseAt(vec2(dist*.39,.19));
      float line=135.*dist+.47*hair;
      float tool=sin(line)*(1.-smoothstep(1.,3.14,135.*length(fwidth(p.xy))*.81));
      float sweep=smoothstep(.018,.22,dist);
      brush=(.212*pow(lobe,4.)+.095*pow(lobe,24.)-.066)*sweep-.043;
      brush+=.144*hair+.044*tool+.078*noiseAt(p.xy*.118);
      brush-=.155*smoothstep(.65,.709,dist);
      brush+=.072*band(dist,.672,.009,.015+fwidth(dist))*(.38+lobe);
      R=normalize(R+.144*(axis.x*normalize(right)+axis.y*normalize(up))*sweep);
      diffuse=.617;
    }
#endif
  }
#ifdef MACHINED
  if(style==6.){
    vec2 ray=p.xy/max(.001,radius);
    vec2 lamp=normalize(vec2(dot(V+L,right),dot(V+L,up))+.0001);
    float shine=abs(dot(ray,lamp));
    float streak=noiseAt(ray*1.05+p.xy*.003)+.6*noiseAt(ray*.29+p.xy*.004);
    brush=.194*streak+.058*noiseAt(p.xy*.126);
    brush+=.314*pow(shine,5.)+.146*pow(shine,36.)-.119;
    R=normalize(R+.124*(ray.x*normalize(right)+ray.y*normalize(up))*dot(ray,lamp));
    diffuse=.565;
  }
  if(style==7.){
    float frost=noiseAt(p.xy*.084)+.59*noiseAt(p.xy*.196);
    vec2 fleck=vec2(noiseAt(p.xy*.112),noiseAt(p.xy*.123+.3));
    vec3 facets=normalize(N+.59*(fleck.x*normalize(right)+fleck.y*normalize(up)));
    float flash=pow(max(0.,dot(facets,normalize(L+V))),62.);
    brush=.227*frost+.248*flash-.042;
    diffuse=.758;
  }
  if(style==8.){
    vec2 axis=normalize(p.xy+.0001);
    float curl=radius*.137;
    vec2 spiral=mat2(cos(curl),sin(curl),-sin(curl),cos(curl))*axis;
    vec2 H=normalize(vec2(dot(V+L,right),dot(V+L,up))+.001);
    float lobe=pow(abs(dot(spiral,H)),5.);
    float fine=noiseAt(spiral*.547+p.xy*.003);
    float coarse=noiseAt(spiral*.161+p.xy*.002);
    float score=radius*198.+atan(p.y,p.x)*3.+.28*coarse;
    float cut=cos(score)*(1.-smoothstep(1.,3.12,fwidth(score)));
    brush=.244*fine+.124*coarse+.075*noiseAt(p.xy*.105)+.041*cut;
    brush+=.29*lobe+.079*pow(lobe,6.)-.131;
    diffuse=.54;
    R=normalize(R+.152*(dot(spiral,H)+fine*.26)*(right*axis.y-up*axis.x));
  }
  if(style==10.){
    vec2 axis=p.xy/max(.001,radius);
    vec2 light=normalize(vec2(dot(V+L,right),dot(V+L,up))+.001);
    float turn=dot(light,axis);
    float curl=dot(light,vec2(-axis.y,axis.x));
    float wave=radius*72.5;
    float line=cos(wave)*(1.-smoothstep(.87,3.04,fwidth(wave)));
    float polish=noiseAt(vec2(radius*.16,.13))+.48*noiseAt(p.xy*.113);
    float sweep=pow(abs(turn),7.);
    float plane=sin(84.*atan(p.y,p.x)+.83*radius)*(1.-smoothstep(.1,.49,length(fwidth(axis))*9.));
    brush=.127*polish+.041*line+.314*sweep-.054*curl*curl+.046*plane*curl;
    R=normalize(R+.076*(axis.x*normalize(right)+axis.y*normalize(up))*(turn+.37*plane));
    diffuse=.39;
  }
#endif
  if(style==1.||style==3.||style==4.||style==8.||style==10.){
    vec2 toolAxis=style==3.?normalize(vec2(-.16,1.)):p.xy/max(.0001,radius);
    float toolCoordinate=style==3.?p.y-.33*sq(fract((p.x+.16*p.y)*.485)-.5):radius;
    float resolved=1.-smoothstep(.009,.093,length(fwidth(p.xy)));
    float grain=noiseAt(vec2(toolCoordinate*.083,.0032*(p.x-p.y)));
    vec2 wear=mat2(.866,.5,-.5,.866)*p.xy;
    float hair=noiseAt(wear*vec2(.0038,.147));
    float scratch=smoothstep(.302,.451,abs(hair))*(.22+.78*smoothstep(-.23,.24,noiseAt(.021*p.xy)));
    float detail=resolved*smoothstep(.44,.94,axial);
    vec3 tangent=normalize(toolAxis.x*right+toolAxis.y*up+.00001);
    vec3 slope=tangent*grain*.071+normalize(up)*(.106*scratch*sign(hair));
    R=normalize(R+detail*(slope-N*dot(N,slope)));
    brush+=detail*(.049*grain+.079*scratch*(.59+dot(roomRay(R),normalize(vec3(-.6,.51,.71)))));
  }
#endif
  float value = mix(studio(R,diffuse*.315),mix(.079+.54*lambert,.12+.61*lambert,rig.z),diffuse);
#ifdef CASE_METAL
  if (style == 1. && axial<.55){
    float line=noiseAt(vec2(p.z*.22,atan(p.y,p.x)*.8));
    brush=.19*line+.076*noiseAt(vec2(p.z*.081,atan(p.y,p.x)*.09));
    value+=.14*smoothstep(-.54,.69,roomRay(R).x)-.062;
  }
  if (style == 1. && axial>.93){
    vec2 axis = normalize(p.xy+vec2(.0001));
    vec2 H = normalize(vec2(dot(V+L,right), dot(V+L,up))+.001);
    float lobe = pow(abs(dot(axis,H)),6.);
    float glint=pow(abs(dot(axis,H)),27.);
    float crossLight=pow(abs(dot(axis,vec2(-H.y,H.x))),3.);
    float cut=radius*21.9;
    float lines=cos(6.283*cut)*(1.-smoothstep(.21,.59,fwidth(cut)));
    value+=.232*lobe+.135*glint-.066*crossLight-.088+.038*lines;
  }
  float satin=smoothstep(.01,.27,tint.r-tint.b);
  float titanium=(1.-smoothstep(.01,.12,abs(tint.r-.72)))*(1.-smoothstep(.04,.12,abs(tint.b-.70)));
  if(style==9.||style==0.||style==2.||style==1.){
    vec2 uv=mix(vec2(p.z,radius+atan(p.y,p.x)*2.4),p.xy,smoothstep(.43,.84,axial));
    if(bracelet)uv+=st;
    float grainLine=noiseAt(uv*vec2(.217,.0042));
    float textureFine=noiseAt(uv*.15);
    float buff=noiseAt(uv*vec2(.04,.002));
    float polish=style==9.?1.:0.;
    brush+=(.016+.07*diffuse)*grainLine+(.024-.011*polish)*buff+(.018-.009*polish+.084*titanium)*textureFine;
    if(style==9.||style==2.){
      vec3 dir=roomRay(R);
      float footprint=clamp(length(fwidth(dir)),.001,.34);
      float blur=.034+footprint*.65+.17*diffuse;
      float key=softbox(R,blur);
      float mask=smoothstep(-.32,.36,dir.z);
      float section=dot(dir.xy,vec2(.921,-.39));
      float ribbon=band(section,.647,.138,blur+.026)*mask;
      float divider=band(section,.775,.029,.015+blur)*mask;
      float flag=band(dir.x-.11*dir.y,-.58,.075,.051+blur)*mask;
      float card=max(.0,dot(dir,normalize(vec3(-.28,-.73,.62))));
      float second=pow(card,29.);
      vec3 edgeAxis=normalize(vec3(.81,.18,.56));
      vec3 crossAxis=normalize(vec3(-.18,.81,0.));
      float facing=dot(dir,edgeAxis);
      float tangent=dot(dir,cross(edgeAxis,crossAxis))/max(.19,facing);
      float lengthwise=dot(dir,crossAxis)/max(.19,facing);
      float strip=band(tangent,.07,.066,.025+blur)*band(lengthwise,-.08,.93,.12+blur)*smoothstep(.31,.77,facing);
      float plate=(.356*key+.147*ribbon+.632*second-.106*divider+.309*strip)*(1.-diffuse*.67);
      float scratch=noiseAt(uv*vec2(.183,.0015)+.0018*buff);
      float tool=uv.x*198.+.47*buff+.36*scratch;
      float grooves=cos(tool)*(1.-smoothstep(.65,3.12,fwidth(tool)));
      float specular=pow(clamp(1.-abs(dot(normalize(L+V),normalize(up))),0.,1.),7.);
      brush+=grooves*(.011+.029*diffuse)*(.49+.51*specular);
      float resolved=1.-smoothstep(.02,.118,length(fwidth(uv)));
      brush+=resolved*(.056*scratch+.051*textureFine)*(.36+plate);
      float reflectedBand=dot(dir.xy,vec2(.48,.877));
      float rim=band(reflectedBand,.476,.048,.027+blur)*smoothstep(.14,.72,dir.z);
      float scrim=band(reflectedBand,.321,.104,.069+blur)*mask;
      float grazing=pow(clamp(1.-abs(dot(N,V)),0.,1.),2.);
      value=value*(1.-.27*scrim)+rim*(.068+.24*grazing+.123*polish);
      float feather=smoothstep(-.84,.78,dir.y-.27*dir.x);
      float edgeCard=band(dir.x-.19*dir.y,.344,.062,.045+blur)*smoothstep(.35,.78,dir.z);
      value=value*(.892-.241*flag)+plate+.025+(.08+.16*feather)*edgeCard*(1.-diffuse);
      value+=.036*feather*(1.-smoothstep(.12,.69,value));
      value+=.029*pow(max(.0,1.-abs(dot(N,V))),2.);
      if(bracelet){
        brush*=1.-.36*polish;
        float horizon=dir.y-.28*dir.x;
        float rail=band(horizon,.33,.047,.046+blur);
        float shadow=band(horizon,.19,.061,.085+blur);
        float contrast=.42+.58*polish;
        value+=mask*contrast*(.17*rail-.14*shadow);
        value-=.24*max(0.,value-.81);
      }
    }
    value=mix(value,.29+.51*lambert,.26*titanium);
    value+=.07*satin*pow(max(0.,dot(N,normalize(L+V))),38.);
  }
#endif
  value+=brush;
#ifdef BLADE
  {
    float hair=noiseAt(vec2(p.x*.193,p.y*.003))+noiseAt(vec2(p.x*.062,p.y*.002))*.72;
    vec3 dir=roomRay(R);
    float aa=min(.18,length(fwidth(dir))*.38);
    float glint=softbox(R,.012);
    float strip=band(dir.x+.312*dir.y,.52,.058,.038+aa)*smoothstep(-.12,.33,dir.z);
    value+=mix(.207,.114,rig.z)*(1.-smoothstep(.016,.357,value));
    float flank=band(dir.x-dir.y*.32,-.715,.108,.064+aa)*smoothstep(.22,.68,dir.z);
    float sky=smoothstep(-.65,.68,dir.y+.28*dir.x);
    float blade=band(dir.y-.233*dir.x,.421,.062,.041+aa)*smoothstep(.14,.63,dir.z);
    float cut=band(dir.y-.233*dir.x,.552,.062,.062+aa);
    value=value*(1.-.32*cut)+.285*glint+.147*strip+.038*hair+.014*noiseAt(p.xy*.071)+.31*blade;
    value+=.23*flank+(.124+.13*sky+.14*lift)*(1.-smoothstep(.18,.72,value));
    float bevelLight=dot(N,normalize(right));
    float plane=abs(bevelLight);
    float gleam=band(dir.x-.38*dir.y,.156,.113,.106+aa);
    float highlight=.5+.5*dot(normalize(right),L);
    float facet=smoothstep(.025,.19,plane)*(1.-smoothstep(.63,.994,plane));
    value*=1.+.255*facet*sign(bevelLight)*(2.*highlight-1.);
    value+=.152*gleam*facet+.047*facet;
    float stroke=smoothstep(.38,8.4,abs(p.y));
    float taper=dot(normalize(up),L)*p.y*.048;
    float feather=band(dir.y-.19*dir.x+taper,.37,.24,.16+aa);
    float polish=1.-smoothstep(.018,.147,length(fwidth(p.xy)));
    float lap=noiseAt(p.xy*vec2(.128,.0026))+.45*noiseAt(p.xy*vec2(.294,.009));
    value+=stroke*(.102*feather-.058+.086*polish*lap);
    vec3 near=normalize(dir-vec3(eye.xy*.021,0.));
    float overhead=smoothstep(-.42,.58,near.y-.46*near.x);
    float flag=band(near.y-.46*near.x,.045,.05,.052+aa);
    value=value*(.7+.44*overhead)-.17*flag*(1.-.5*plane)+.1*overhead*glint;
    float excess=max(0.,value-.78);
    value=min(value,.78)+excess/(1.+1.7*excess);
    value+=stroke*(.056*polish*lap-.057*(1.-feather));
    vec3 facetRay=roomRay(normalize(R-vec3(eye.xy*.038,0.)));
    float sweep=dot(facetRay.xy,vec2(-.719,.695));
    float keyShape=band(sweep,.385,.148,.089+aa);
    float cutLine=band(sweep,.606,.035,.036+aa);
    float edgeGlow=band(sweep,-.31,.072,.071+aa);
    float streak=.26*keyShape+.19*cutLine+.31*edgeGlow;
    float coolEdge=smoothstep(.21,.92,facetRay.z);
    value+=streak*coolEdge*(.38+.62*facet)+.045*lap*polish;
    value+=.063*(1.-stroke)*(.47+.53*overhead);
    float tilt=dot(normalize(up),keyRay(vec3(-.53,.85,0.)));
    float line=dot(roomRay(-eye).xy,vec2(-.858,.514))*.061+.17*tilt+.25*bevelLight;
    float panel=band(line,.41,.095,.096+.53*aa);
    float divider=band(line,.56,.059,.061+.35*aa);
    float gloss=mix(.83,1.02,smoothstep(-.47,.63,line));
    value*=gloss-.14*divider;
    value+=facet*(.335*panel+.117*band(line,-.326,.086,.057+aa))*smoothstep(.36,1.21,abs(p.y));
    value+=.039*lap;
  }
#endif
#ifdef CASE_METAL
  if(style==1.||style==2.||style==9.){
    float polished=style==9.?1.:0.;
    float macro=localLight?1.:0.;
    vec3 r=roomRay(normalize(R-vec3(eye.xy*.009,0.)));
    float axis=dot(r.xy,vec2(.827,.562));
    float softness=.056+.113*diffuse+min(.19,length(fwidth(r))*.55);
    float field=smoothstep(-.11,.61,r.z);
    float silk=band(axis,.118,.292,.122+softness);
    float shade=band(axis,-.278,.135,.063+softness);
    float roll=smoothstep(-.67,.42,axis);
    float slit=band(axis,-.076,.051,.025+softness);
    float contrast=.50+.50*macro;
    value=mix(value,value*(.79+.195*roll-.31*shade)+.105*silk+.196*slit,field*contrast);
    float peak=max(0.,value-.62);
    float shoulder=.41+.13*polished;
    value=mix(value,min(.62,value)+shoulder*(1.-exp(-peak/shoulder)),.32+.62*macro);
    vec2 tool=mix(vec2(p.z,p.x+p.y),p.xy,smoothstep(.47,.89,axial));
    if(bracelet)tool+=st;
    float grain=noiseAt(tool*vec2(.118,.0022))+.52*noiseAt(tool*vec2(.047,.00071));
    float tooth=noiseAt(tool*.126)+.4*noiseAt(tool*.048);
    float depth=1.-smoothstep(.04,.143,length(fwidth(tool)));
    value+=depth*(.032+.05*macro)*(grain*(1.-.71*polished)+.43*tooth)*(.42+min(1.,value));
  }
#endif
  float edge = pow(max(0.,1.-abs(dot(N,V))),5.);
  vec3 light=mix(vec3(.981,.995,1.006),vec3(1.041,1.,.967),.5+.5*R.x);
  float reflectedFloor=smoothstep(.06,.83,-R.z-.29*R.y);
  light*=mix(vec3(1.),bounce,reflectedFloor*(1.-.43*diffuse));
#ifdef CASE_METAL
  if(style==9.||style==0.)value=max(0.,value+.36*(smoothstep(.1,.86,value)-.03-value)*(1.-smoothstep(.9,1.3,value)));
#endif
  vec3 reflectance=mix(warmShade(tint,value),vec3(1.),edge);
#ifdef CASE_METAL
  vec3 reflectedSky=mix(vec3(.885,.951,1.058),vec3(1.033,1.,.948),smoothstep(-.68,.63,roomRay(R).y-.18*R.x));
  light*=mix(vec3(1.),reflectedSky,(1.-smoothstep(.55,1.16,value))*(.74-.3*diffuse));
#endif
  vec3 color=reflectance*value*light;
  color+=.181*max(0.,value-.93)+edge*.112;
  color+=bounce*reflectedFloor*.054*(1.-smoothstep(.19,.77,value));
  vec3 bounced=reflectedMetal(color,reflectance,R,N,diffuse);
  color=mix(bounced,color,style==15.?.73*smoothstep(.62,.96,axial):0.);
#ifdef BLADE
  {
    float bevel=1.-smoothstep(.47,.994,axial);
    float blued=smoothstep(.123,.383,tint.b-tint.r);
    float dark=1.-smoothstep(.18,.652,tint.r);
    float ribbon=band(roomRay(R).x+.41*roomRay(R).y,-.271,.059,.119);
    color+=vec3(.114,.119,.139)*dark*(.197+bevel)*(value+.66*ribbon);
    color+=vec3(.021,.049,.158)*blued*(ribbon+.37*bevel);
  }
#elif defined(CASE_METAL)
  if(style==14.){
    float gloss=.54*softbox(R,.053)+.37*pow(max(0.,dot(N,normalize(V+L))),47.);
    float grain=.027*noiseAt(p.xy*.142)+.016*noiseAt(p.xy*.034);
    color=tint*(.51+.361*lambert+.114*value+grain)+.187*gloss+.128*edge;
  }
#endif
  color+=pow(max(0.,dot(N,normalize(V+L))),320.)*.157;
#ifdef MACHINED
  if(style==5.){
    float polish=noiseAt(vec2(p.x*.184,p.y*.011))+.52*noiseAt(p.xy*.162);
    color*=.69+.278*value+.126*polish;
    float slot=abs(p.y);
    float chamfer=max(smoothstep(.545,.579,radius),1.-smoothstep(.064,.099,slot));
    float oxide=smoothstep(.16,.31,tint.b-tint.r);
    vec3 ray=roomRay(R);
    float cobalt=pow(max(0.,dot(N,normalize(V+L))),59.);
    float shine=band(dot(ray,normalize(vec3(.806,-.576,.107))),-.365,.062,.109);
    float edgeLine=band(radius,.545,.004,.009)+band(slot,.097,.002,.007);
    color+=mix(vec3(.088),vec3(.041,.16,.43),oxide)*cobalt+.31*chamfer*value;
    color+=oxide*(vec3(.063,.083,.235)*shine+vec3(.087,.013,.121)*(1.-axial));
    float sweep=band(ray.x+.42*ray.y,-.42,.108,.083)*smoothstep(-.14,.64,ray.z);
    float halo=band(radius,.492,.008,.006+fwidth(radius));
    float lapping=noiseAt(p.xy*vec2(.008,.172));
    color+=.042*halo+.067*lapping+.092*edgeLine*(.23+value)+.099*softbox(R,.023)+sweep*(.065+.068*oxide);
    color*=1.-.24*(1.-smoothstep(.074,.127,slot))*(1.-axial);
  }
  bool machined=style==3.||style==4.||style==6.||style==7.||style==8.||style==10.;
  if(machined){
    float soft=studio(R,.27);
    color+=tint*(.084+.081*soft)*axial*(1.-smoothstep(.41,.93,value));
  }
#endif
  if(lift>0.){
    vec3 ray=roomRay(R);
    float rim=band(ray.y+.39*ray.x,.14,.144,.16+min(.22,length(fwidth(ray))));
    float fill=smoothstep(-.79,.79,ray.y-.46*ray.x);
    float low=1.-smoothstep(.19,.81,value);
    color+=lift*low*(tint*(.046+.123*fill)+vec3(1.,.953,.874)*(.142*rim+.05*edge));
  }
  color *= .077 + .923*contact();
  gl_FragColor = vec4(color,1.);
}`

export const luminousFill = surface(
  `
void main(){
  vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(eye);
  vec3 L=keyRay(normalize(vec3(-.32,.48,.82)));
  vec2 xy=p.xy;
  float powder=noiseAt(xy*.147)+.53*noiseAt(xy*.267);
  float binder=noiseAt(xy*.034)+.61*noiseAt(xy*.074);
  float density=.152*powder+.1*binder+.048*noiseAt(xy*.012);
  float crystal=smoothstep(.26,.62,powder);
  float rim=st.y*(1.-smoothstep(.004,.066,st.x+.006*binder));
  float scatter=1.-abs(dot(N,V));
  float fill=.677+.173*dot(N,L)+density;
  fill*=1.-.19*rim-.12*scatter;
  fill*=.82+.18*contact();
  vec3 H=normalize(V+L);
  float sparkle=crystal*(.036+.143*pow(max(.0,dot(N,H)),13.));
  float shine=.088*pow(max(.0,dot(N,H)),68.);
  vec3 pigment=tint*fill+sparkle+shine;
  float glow=.892+.856*density+.025*crystal;
  glow*=1.-.268*rim-.242*scatter;
  vec3 energy=mix(vec3(.159,.986,.816),vec3(.351,1.02,.965),smoothstep(.816,1.092,glow));
  vec3 phosphor=energy*glow/max(.01,rig.y*illuminance(lampPosition()));
  gl_FragColor=vec4(mix(phosphor,pigment,smoothstep(.23,.68,rig.y)),1.);
}`,
  [1, 0.991, 0.909],
).mat

export function metal(tint = [0.97, 0.985, 1], finish = 0, bracelet = false) {
  const result = surface(alloy, tint, finish)
  const family =
    finish === 15 ? 'BLADE' : finish >= 3 && finish <= 10 && finish !== 9 ? 'MACHINED' : 'CASE_METAL'
  result.mat.uniforms.bracelet = { value: bracelet }
  result.mat.defines[family] = 1
  solidMaterials.add(result.mat)
  return result
}

export const alloys = {
  steel: [0.958, 0.973, 0.988],
  yellow: [1, 0.854, 0.623],
  rose: [1, 0.786, 0.689],
  titanium: [0.738, 0.728, 0.704],
  graphite: [0.284, 0.29, 0.307],
  bronze: [0.904, 0.67, 0.449],
} satisfies Record<Design['metal'], [number, number, number]>

export const brassTint: [number, number, number] = [0.966, 0.85, 0.545]

const plating = {
  rhodium: [0.948, 0.946, 0.936],
  gilt: alloys.yellow,
  copper: alloys.rose,
  ruthenium: [0.389, 0.4, 0.425],
}
export const striped = metal(plating.rhodium, 3)
const screwColors = {
  blueHead: [0.067, 0.171, 0.413],
  brightHead: alloys.steel,
  blackHead: [0.176, 0.18, 0.19],
  giltHead: alloys.yellow,
}
export const screwMetal = metal(screwColors.blueHead, 5)
const rimColors = {
  goldRotor: alloys.yellow,
  whiteRotor: plating.rhodium,
  roseRotor: alloys.rose,
  slateRotor: plating.ruthenium,
}
export const rotorMetal = metal(rimColors.goldRotor, 10)
export const rotorEdge = metal(rimColors.goldRotor)
const innerRim =
  reflections +
  `
uniform vec3 enamel;
void main(){
  vec3 normal=normalize(n)*(gl_FrontFacing?1.:-1.);
  vec3 V=normalize(eye),R=reflect(-V,normal);
  vec3 axis=normalize(cross(right,up));
  float lip=abs(dot(axis,normal));
  float recess=clamp((p.z-.14)/1.68,0.,1.);
  float top=smoothstep(.09,.39,lip);
  float width=smoothstep(.01,.29,recess)*(1.-.38*smoothstep(.79,1.,recess));
  float light=studio(R,.115);
  float brushed=noiseAt(vec2(p.z*.12,dot(p.xy,vec2(.0023,.0012))));
  float angled=pow(max(0.,1.-abs(dot(normal,V))),3.);
  vec3 reflection=mix(.206*enamel,tint*.09,recess);
  vec3 value=reflection+tint*(.094+light*.254+.049*brushed+.098*angled)*width;
  vec3 polished=tint*(.39*light+.418*softbox(R,.034)+.047);
  gl_FragColor=vec4(mix(value,polished,top),1.);
}`

export function caseMaterials() {
  const rehaut = surface(innerRim, alloys.steel)
  const enamel = new Vector3()
  rehaut.mat.uniforms.enamel = { value: enamel }
  const accent = metal(undefined, 9, true),
    satinAccent = metal(undefined, 2, true),
    satinLink = metal(undefined, 2, true),
    polishedLink = metal(undefined, 9, true),
    mirror = metal(undefined, 9),
    etch = metal(undefined, 2),
    brushed = metal(undefined, 1),
    linear = metal(undefined, 2)
  return {
    rehaut: rehaut.mat,
    accent: accent.mat,
    satinAccent: satinAccent.mat,
    satinLink: satinLink.mat,
    polishedLink: polishedLink.mat,
    etch: etch.mat,
    mirror: mirror.mat,
    brushed: brushed.mat,
    linear: linear.mat,
    change({ metal: key, bridge, accent: inlay, machining, screw, rotor, dial }: Design) {
      etch.uniforms.tint.value.fromArray(alloys[key]).multiplyScalar(0.52)
      enamel.fromArray(finishes[dial].rgb)
      striped.uniforms.style.value = { stripes: 3, pearl: 4, rays: 6, frost: 7 }[machining]
      screwMetal.uniforms.tint.value.fromArray(screwColors[screw])
      for (const surface of [rotorMetal, rotorEdge]) surface.uniforms.tint.value.fromArray(rimColors[rotor])
      const color = {
        matching: alloys[key],
        sun: alloys.yellow,
        blush: alloys.rose,
        carbon: alloys.graphite,
        white: alloys.steel,
      }
      accent.uniforms.tint.value.fromArray(color[inlay])
      satinAccent.uniforms.tint.value.fromArray(color[inlay])
      striped.uniforms.tint.value.fromArray(plating[bridge])
      for (const m of [mirror, brushed, linear, rehaut, satinLink, polishedLink])
        m.uniforms.tint.value.fromArray(alloys[key])
    },
  }
}

export type CaseMaterials = ReturnType<typeof caseMaterials>

const dialShader = reflections + secondaryLight + outlineMetric + dialFinish

export function dialMaterials() {
  const main = surface(dialShader, finishes.midnight.rgb)
  const seconds = surface(dialShader, finishes.midnight.rgb, 4)
  solidMaterials.add(main.mat)
  const families = new Set(Object.values(finishes).map(({ style }) => dialFamily(style)))
  families.delete('SUNBURST')
  const variants = Array.from(families, (family) => {
    const mat = surface(dialShader, finishes.midnight.rgb).mat
    mat.defines[family] = 1
    return mat
  })
  main.mat.defines.SUNBURST = 1
  seconds.mat.defines.SUNBURST = 1
  const form = new Vector2(2, 0)
  main.mat.uniforms.form = { value: form }
  const opening = { value: 1 }
  main.mat.uniforms.opening = opening
  const trackFinish = { value: 0 }
  main.mat.uniforms.trackFinish = trackFinish
  seconds.mat.uniforms.trackFinish = { value: 0 }
  seconds.mat.uniforms.opening = { value: 1 }
  seconds.mat.uniforms.form = { value: new Vector2(2, 0) }
  return {
    variants,
    polished: metal(alloys.steel, 15),
    main: main.mat,
    seconds: seconds.mat,
    change(
      key: Design['dial'],
      register: Design['dial'],
      shape: Outline,
      scale: number,
      track: Design['track'],
    ) {
      opening.value = scale
      trackFinish.value = track === 'clear' ? 0 : track === 'railway' || track === 'blocks' ? 2 : 1
      form.set(profiles[shape].power, profiles[shape].rise)
      const { rgb, style } = finishes[key]
      const family = dialFamily(style)
      if (!main.mat.defines[family]) {
        main.mat.defines = { [family]: 1 }
        main.mat.needsUpdate = true
      }
      main.uniforms.style.value = style
      main.uniforms.tint.value.fromArray(rgb)
      seconds.uniforms.tint.value.fromArray(finishes[register].rgb)
    },
  }
}

export { surface, reflections }
