import { articulate, braceletPair, endLink, springBarY as barY } from './bracelet.ts'
import { type BufferGeometry, type Group, MathUtils, Mesh } from 'three'
import { disk, group, lathe } from './geometry.ts'
import { dimensions, frameWidth, endScale } from '../sizing.ts'
import { original, buckleStyle, bandScale, hasStitching, isBracelet } from '../design.ts'
import type { Design, Bracelet } from '../design.ts'
import type { CaseMaterials } from './surface.ts'
import { extension, shoulderY } from './case.ts'
import { strapSection, saddleStitches, stitchPitch, stitchStart, edgeInset } from './strap.ts'
import { strapFit } from './strap-path.ts'
import { strapHardware } from './buckle.ts'
import { surface } from './surface.ts'

const skins = {
  orchid: [0.544, 0.383, 0.597],
  powder: [0.462, 0.594, 0.711],
  shellPink: [0.892, 0.637, 0.609],
  aubergine: [0.206, 0.072, 0.151],
  espresso: [0.218, 0.099, 0.048],
  saddle: [0.512, 0.273, 0.124],
  black: [0.067, 0.06, 0.054],
  ocean: [0.06, 0.119, 0.213],
  pine: [0.156, 0.216, 0.146],
  sienna: [0.764, 0.289, 0.082],
  chalk: [0.819, 0.801, 0.736],
  ash: [0.157, 0.154, 0.167],
  stone: [0.53, 0.459, 0.361],
  oxblood: [0.294, 0.061, 0.052],
}

const grainShader = `
uniform float style;

vec2 cell(vec2 v) {
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xx+p.yz)*p.zy);
}
vec3 softFinish(vec3 N,vec3 V,float roughness,float textureGrip){
  vec3 reflected=roomRay(normalize(reflect(-V,N)-vec3(eye.xy*.023,0.)));
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float spread=.12+.21*roughness;
  vec3 source=normalize(vec3(-.61,.63,.48));
  vec3 across=normalize(vec3(.63,.61,0.));
  float incidence=max(0.,dot(reflected,source));
  vec2 card=vec2(dot(reflected,across),dot(reflected,cross(source,across)));
  float window=exp(-sq(card.x/(spread+.081))-sq(card.y/(spread+.33)))*incidence;
  float edge=dot(reflected,normalize(vec3(.7,.46,.55)));
  float fill=pow(max(0.,edge),mix(32.,7.,roughness));
  float roll=smoothstep(.14,.9,reflected.y+.23*reflected.x);
  float coat=(.106+.13*rim)*window+(.032+.072*rim)*fill+.024*roll;
  return mix(vec3(.83,.924,1.),vec3(1.,.946,.865),incidence)
    *coat*(1.44-.78*roughness)*max(.14,1.+textureGrip);
}
vec4 skin(vec2 uv,float cutoff){
  vec2 warp=vec2(noiseAt(uv*.00281),noiseAt(uv.yx*.00213+vec2(.17,.52)));
  uv+=.32*warp+.76*vec2(noiseAt(uv*.00042),noiseAt(uv.yx*.00053+.36));
  vec2 grid=floor(uv),f=fract(uv);
  vec2 a=vec2(4.),b=a;
  float first=32.,second=32.,seed=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 o=vec2(float(i),float(j));
    vec2 jitter=cell(grid+o);
    vec2 delta=o+.085+.83*jitter-f;
    float d=dot(delta,delta);
    if(d<first){
      b=a;second=first;
      a=delta;first=d;seed=jitter.x;
    }else if(d<second){
      b=delta;second=d;
    }
  }
  float spacing=max(.31,length(a-b));
  float width=.112+.115*seed+.095*warp.y;
  float edge=clamp((second-first)/(.004+2.*width*spacing),0.,1.);
  float height=edge*edge*(3.-2.*edge);
  vec2 slope=(a-b)/spacing*(6.*edge*(1.-edge)/width);
  float pore=(1.-smoothstep(.0007,.014,first))*smoothstep(.28,.67,seed);
  return vec4((height-.55)*cutoff,slope*cutoff,pore*cutoff*cutoff);
}
struct Weave {
  float height;
  float shade;
  float warp;
};
Weave cloth(vec2 t,vec2 warpNoise,float edge,float footprint,bool coated){
  vec2 axis=coated?mat2(.7071,.7071,-.7071,.7071)*t:t;
  vec2 grid=axis*(coated?vec2(4.28,4.05):vec2(2.61,2.84));
  grid+=.061*warpNoise+.068*sin(axis.yx*1.38)+.03*sin(axis.yx*4.32);
  vec2 wave=cos(3.14159*grid);
  vec2 d=2.*fract(grid+.5)-1.;
  vec2 crown=sqrt(max(vec2(0.),1.-d*d));
  vec2 rise=.76*crown+.278*vec2(1.,-1.)*wave.yx*sign(wave);
  float warp=smoothstep(-.119,.119,rise.x-rise.y);
  float yarn=mix(rise.y,rise.x,warp);
  vec2 slub=vec2(noiseAt(axis*vec2(.019,.0025)),noiseAt(axis*vec2(.0025,.019)));
  float strand=mix(slub.y,slub.x,warp);
  float fuzz=noiseAt(axis*vec2(.073,.021)+.004*warpNoise);
  float scale=footprint*(coated?4.28:2.84);
  float resolved=1.-smoothstep(.24,.61,scale);
  vec2 twist=cos(grid*18.85+grid.yx*2.97+3.1*slub);
  float fiber=mix(twist.y,twist.x,warp)*(1.-smoothstep(.089,.19,scale));
  float binding=1.-smoothstep(1.72,2.11,edge);
  float weave=resolved*mix(yarn-.81,.38*(crown.x-.73),binding);
  float height=(coated?.034:.063)*weave+.0045*strand+.0017*fiber;
  float shade=(coated?.47:.62)*weave+.24*strand+.143*fuzz+.05*fiber-.112*binding;
  return Weave(height,shade,mix(.5,warp,resolved));
}
vec3 relief(vec3 N, float h) {
  vec3 dx=-dFdx(eye), dy=-dFdy(eye);
  vec3 r=cross(dy,N), s=cross(N,dx);
  float det=dot(dx,r);
  vec3 g=sign(det)*(dFdx(h)*r+dFdy(h)*s);
  return normalize(N-g/max(max(abs(det),.00000001),length(g)*1.9));
}
`
const shader =
  grainShader +
  `
varying vec4 layoutUV;
uniform vec4 keeperBounds;
void main(){
  vec2 t=vec2(layoutUV.x,st.x);
  float y=layoutUV.y;
  float edge=st.y;
  float fold=1.-smoothstep(-.51,2.8,y);
  vec2 skew=mat2(.92388,.38268,-.38268,.92388)*t;
  float micro = noiseAt(skew*.017);
  float joint=st.x+4.36+.073*micro+.084*sq(t.x*.1);
  float underside=style<3.?1.-smoothstep(-.06,.06,joint):0.;
  float fleck = noiseAt(skew*.081);
  float bloom = noiseAt(t*.0038);
  float pores = noiseAt(skew*.042+.41);
  vec2 warp=vec2(noiseAt(t*.0054)+.39*micro,bloom+.17*micro);
  float footprint=max(length(dFdx(t)),length(dFdy(t)));
  float coarse=1.-smoothstep(.053,.198,footprint);
  float fine=1.-smoothstep(.012,.083,footprint);
  float figure=noiseAt(t*vec2(.0012,.0049));
  float nap=noiseAt(t*vec2(.047,.008)+.0026*warp);
  vec2 slope=vec2(0.);
  float grain=0.,follicle=0.;
  if(style<2.){
    vec2 uv=skew*(style==0.?vec2(2.31,3.28):vec2(1.41,2.13))+.44*warp+.034*pores;
    vec4 pebble=skin(uv,coarse);
    vec4 detail=skin(uv*2.14+vec2(12.,9.)+.057*micro,fine);
    grain=pebble.x+.52*detail.x;
    slope=mat2(.92388,-.38268,.38268,.92388)*((pebble.yz+.63*detail.yz)*vec2(.012,.017));
    follicle=.45*pebble.w+detail.w;
  }
  float grainBreak=noiseAt(vec2(t.x*.008,t.y*.064)+.006*bloom);
  float dye=noiseAt(t*.0016)*.194+.069*bloom+.035*micro;
  float crease=band(edge,.66,.069,.051)+.54*band(edge,${edgeInset.toFixed(3)},.26,.13);
  float stitch=fract((y-${stitchStart.toFixed(3)})/${stitchPitch.toFixed(3)});
  float hole=length(vec2(edge-${edgeInset.toFixed(3)},min(stitch,1.-stitch)*${stitchPitch.toFixed(3)}));
  float trough=band(edge-.23*(stitch-.5),${edgeInset.toFixed(3)},.23,.2);
  float last=abs(layoutUV.z);
  float seam=smoothstep(.39,.814,y)*(1.-smoothstep(last,last+.29,y));
  float wrinkle=noiseAt(vec2(t.x*.0025,t.y*.03+.002*abs(t.x)+.004*warp.x));
  float burnish=band(edge,.53,.15,.11)+.64*band(edge,${edgeInset.toFixed(3)},.38,.26);
  float reliefHeight=.002*micro+.008*bloom+.009*fold*wrinkle;
  float pigment=.091*grain+.059*micro+.042*fleck+.046*pores+dye+.085*figure-.173*follicle;
  float gloss=.131+.038*bloom+.033*fold+.022*burnish+.026*grain;
  if(style==0.){
    float pressed=burnish+.74*fold;
    float softness=1.-.48*min(1.,pressed);
    float temper=noiseAt(t*vec2(.0017,.00087)+.0019*warp);
    float breaks=noiseAt(t*vec2(.0016,.026)+.004*bloom+.003*temper);
    float pinch=smoothstep(.16,.48,breaks)*(.38+.62*fold);
    reliefHeight=.74*reliefHeight+softness*(.003*grain-.015*pinch+.005*breaks-.007*follicle);
    pigment=.46*pigment+.142*temper+.069*breaks-.065*pinch-.213*follicle;
    slope*=.37*softness;
    gloss=.137+.026*burnish+.031*fold+.038*temper+.009*grain;
  }
  if(style==1.){
    float halfSeed=(layoutUV.z<0.)?23.:7.;
    float reach=clamp(t.y,0.,90.);
    float rows=t.y*.181+.00037*reach*(2.*t.y-reach);
    float v=rows-.164+.11*sin(rows*1.79+halfSeed)+.05*sin(t.x*.45+rows*1.17);
    v+=.015*sin(t.x*1.18-rows*1.63)+.033*bloom+.004*micro;
    float row=floor(v);
    vec2 cut=cell(vec2(row,halfSeed));
    float u=t.x*(.13+.00052*sq(t.x))+.49+.64*(cut.x-.5);
    u+=.039*sin(.82*t.x+cut.y*6.28)+.04*sin(rows*3.5+cut.x*8.+t.x*.47);
    u+=.017*warp.x+.009*sin(t.y*2.12+t.x*.84);
    vec2 seed=cell(vec2(floor(u),row+halfSeed));
    vec2 d=(.5-abs(fract(vec2(u,v))-.5))*vec2(10.1,5.1);
    float radius=.66+.99*seed.y+.26*figure;
    vec2 delta=radius-d;
    float border=radius-length(max(delta,0.))-min(max(delta.x,delta.y),0.);
    float dist=max(0.,border+.014*pores+.032*bloom+.012*micro);
    float raised=1.-exp(-sq(dist*2.83));
    float crown=1.-exp(-sq(dist*.86));
    float valley=1.-raised;
    float pad=smoothstep(.48,2.29,edge);
    float crossFold=1.-smoothstep(.18,.98,d.y);
    float strength=pad*(.51+.49*crossFold);
    float wrinkles=noiseAt(t*vec2(.019,.0038)+.0021*warp);
    float line=exp(-sq(min(d.x,d.y)/(.084+.16*footprint)));
    float lip=band(dist,.35,.063,.103);
    reliefHeight=.3*reliefHeight+pad*(.046*crown+.025*raised)-strength*(.037*valley+.007*line);
    reliefHeight+=pad*(.005*lip+.013*valley*wrinkles);
    slope*=.13+.34*valley;
    pigment=.4*pigment+pad*(.125*(seed.x-.5)*crown+.032*lip+.19*valley*wrinkles);
    pigment-=strength*(.216*line+.129*valley);
    gloss=(.187+.06*(seed.y-.5)*crown+.046*figure+.027*bloom)*(.92-.48*valley)+.021*lip;
  }
  bool clothBand=style==3.||style==5.;
  Weave weave=Weave(0.,0.,0.);
  if(style==2.)reliefHeight=.004*pores+.009*bloom+.008*micro+.005*nap;
  if(clothBand){
    weave=cloth(t,warp,edge,footprint,style==5.);
    reliefHeight=weave.height+.002*fleck-.024*band(edge,1.969,.049,.116);
  }
  float welt=band(edge,.71,.05,.068+.43*fwidth(edge));
  if(style==8.)reliefHeight=.003*nap+.0025*micro-.023*welt;
  reliefHeight=mix(reliefHeight,.005*pores+.004*fleck+.009*micro,underside);
  bool rubber=style==4.||style==6.||style==7.;
  float channel=0.,rail=0.;
  if(rubber){
    float inset=style==4.?1.87:1.42;
    float border=band(edge,inset,.079,.098+.43*fwidth(edge));
    float panel=smoothstep(inset,inset+.34,edge);
    rail=band(edge,inset-.36,.116,.176);
    float fade=smoothstep(.08,1.24,y);
    if(style==4.){
      float phase=7.54*(t.y-.0029*sq(t.x));
      float rib=cos(phase)*(1.-smoothstep(1.35,3.23,fwidth(phase)));
      channel=panel*(.5-.5*rib);
      reliefHeight=-.068*channel;
    }else if(style==6.){
      float arc=sqrt(sq(t.x)+.64);
      float offset=t.y-.194*arc;
      float pitch=3.14;
      float row=(fract(offset/pitch+.5)-.5)*pitch;
      float blur=.55*min(.59,fwidth(offset));
      float groove=band(row,0.,.108,.131+blur);
      float ridge=band(row,.346,.117,.165+blur);
      float inlay=band(row,.962,.048,.066+blur)*smoothstep(2.96,3.51,arc);
      channel=panel*fade*(groove+.49*inlay);
      reliefHeight=-.129*channel+.029*ridge*panel*fade;
    }else{
      vec2 grid=mat2(.603,.603,-.603,.603)*t;
      vec2 pos=abs(fract(grid+.5)-.5);
      vec2 corner=pos-.318;
      float rim=length(max(corner,0.))+min(max(corner.x,corner.y),0.);
      float blur=.41*min(.35,footprint);
      float cut=smoothstep(.076-blur,.162+blur,rim);
      float vent=mod(floor(grid.x+.5)+2.*floor(grid.y+.5),5.);
      float dent=(1.-smoothstep(.067-blur,.183+blur,length(pos)))*(1.-step(.5,vent));
      channel=panel*fade*(.51*cut+1.28*dent);
      reliefHeight=-.107*channel+.022*panel*fade*cos(6.283*pos.x)*cos(6.283*pos.y);
    }
    channel+=.77*border;
    reliefHeight+=.0021*micro+.0014*fleck-.075*border+.025*rail;
  }else if(style!=8.){
    float edgeLine=band(edge,.65,.036,.09);
    reliefHeight-=.022*crease+.036*seam*trough+.027*edgeLine;
    pigment+=.07*band(edge,.748,.058,.084)-.147*edgeLine;
  }
  vec3 V=normalize(eye);
  vec3 L=keyRay(normalize(vec3(-.65,.64,.52)));
  vec3 N=relief(normalize(n),reliefHeight);
  vec3 along=normalize(cross(N,right)+vec3(.00001));
  vec3 across=cross(along,N);
  if(style<2.){
    slope+=(vec2(nap,grainBreak)*.087+.048*vec2(pores,fleck))*(style==1.?.28:.55);
    slope*=(1.-underside)*smoothstep(.16,.63,edge)*(1.-.35*burnish);
    N=normalize(N-across*slope.x-sign(layoutUV.z)*along*slope.y);
  }
  float light=dot(N,L);
  float spec=pow(max(0.,dot(normalize(L+V),N)),24.);
  float edgeLight=pow(1.-max(0.,dot(N,V)),3.);
  vec3 R=reflect(-V,N);
  float panel=smoothstep(.36,.78,dot(R,keyRay(normalize(vec3(-.68,.63,.4)))));
  float polish=pow(max(0.,dot(N,normalize(L+V))),93.);
  vec3 finishColor=tint;
  if(style<2.){
    float rim=band(edge,.497,.035,.043);
    finishColor=tint*(.826+.258*light+pigment-.21*crease);
    finishColor*=.992+.073*grainBreak*fold+.11*rim-.08*burnish+.053*fold*wrinkle;
    finishColor+=vec3(.95,.938,.92)*(.012+.017*light+gloss*(.31*panel+.83*spec+.61*edgeLight+.83*polish));
    float finishChange=.22*micro+.36*grain+.39*grainBreak+.39*figure-.44*follicle;
    finishColor*=1.-.065*(1.-burnish);
    finishColor+=softFinish(N,V,style==1.?.29:.61,finishChange)*(.35+.42*smoothstep(.09,.48,gloss))*(1.-underside);
    finishColor+=vec3(.98,.86,.71)*(.026*fold+.018*rim)*max(.0,light);
  }else if(style==2.){
    vec2 flow=.0014*warp+.0019*vec2(figure,bloom);
    float comb=noiseAt(skew*vec2(.00094,.00068)+flow);
    float brush=noiseAt(skew*vec2(.011,.0051)+.0028*warp);
    float fiber=noiseAt(t*vec2(.142,.028)+flow)+.62*noiseAt(skew*vec2(.192,.034));
    float direction=tanh(2.43*(comb+.44*brush+.27*nap));
    vec3 pile=normalize(N+along*(.32*direction+.28*bloom)+across*(.31*brush+.44*micro));
    float rake=dot(pile,L)-light;
    float velvet=pow(1.-clamp(dot(V,pile),0.,1.),1.85);
    float shade=.755+.238*light+.176*micro+.182*fleck+.081*figure+.13*bloom+.142*brush-.168*crease;
    finishColor=tint*(shade+.124*rake)+(.167*tint+.084)*(fiber+.53*nap);
    finishColor+=(.14*tint+.052)*(.69+.48*light+.57*rake+.27*direction);
    finishColor+=(.21*tint+.143)*velvet*(1.+.39*fiber);
  }else if(clothBand){
    bool coated=style==5.;
    vec3 H=normalize(V+L);
    vec2 incidence=vec2(dot(across,H),dot(along,H));
    if(coated)incidence=mat2(.7071,.7071,-.7071,.7071)*incidence;
    float glint=mix(exp(-sq(incidence.x*5.)),exp(-sq(incidence.y*5.)),weave.warp);
    float fleece=(.037+.098*edgeLight)*(1.+.63*fleck+.37*micro);
    float finish=coated?.038+.047*spec+.106*glint*(.27+.73*spec)+.065*edgeLight:fleece+.014*glint;
    float flank=band(edge,1.94,.046,.11);
    finishColor=tint*(.734+.29*light+weave.shade+.104*figure+.129*fleck-.21*crease-.27*flank);
    finishColor+=finish*(1.+.61*weave.shade-.52*flank-.39*crease)+.028*band(edge,2.114,.056,.078);
  }
  if(style<3.){
    vec3 backing=mix(vec3(.61,.415,.264),vec3(.816,.678,.494),.14*micro+.46+.52*tint.r);
    finishColor=mix(finishColor,backing*(.762+.269*light+.142*micro+.281*fleck+.107*pores-.12*crease),underside);
    finishColor*=1.-.446*band(joint,.0,.033,.06);
    finishColor+=.052*band(joint,.12,.036,.054);
    float wax=band(edge,.72,.21,.26);
    float creaseFold=fold*band(t.y+.19*bloom,2.05,.18,.27);
    float patina=.043*noiseAt(skew*.0021)+.031*figure-.092*wax-.053*creaseFold;
    finishColor*=1.+patina*(1.-underside);
    float grazing=pow(clamp(1.-abs(dot(V,N)),0.,1.),3.);
    float silk=pow(clamp(dot(R,keyRay(normalize(vec3(.27,-.68,.68)))),0.,1.),8.);
    finishColor+=vec3(1.,.96,.9)*(.047+.074*wax)*(.57*silk+grazing)*(.94+.24*micro);
  }else if(style==8.){
    vec3 H=normalize(L+V);
    float flow=t.x+.051*sin(t.y*.69)+.012*figure+.009*bloom;
    float pick=flow*11.4;
    float threads=cos(pick*6.283)*(1.-smoothstep(.19,.58,fwidth(pick)));
    float spun=noiseAt(vec2(flow*.133,t.y*.0036));
    float cord=noiseAt(vec2(flow*.034,t.y*.0017));
    float silk=.27*threads+.63*spun+.38*cord;
    float roll=dot(across,H)+.034*silk+.026*figure;
    float lengthwise=dot(along,H);
    float ribbon=exp(-sq(roll*6.68)-sq(lengthwise*1.52));
    float sheen=exp(-sq(roll*2.91)-sq(lengthwise*1.19));
    finishColor=tint*(.667+.268*light+.23*silk+.092*figure-.21*welt);
    finishColor+=(.31*tint+.061)*sheen+(.26*tint+.201)*ribbon*(.84+.48*silk+.08*micro);
    finishColor+=(.16*tint+.061)*edgeLight+.021*(.52+light+silk);
  }else if(rubber){
    float bead=noiseAt(t*.083)+.59*pores;
    float matte=.017*micro+.026*bead+.009*bloom;
    float diffuse=.747+.326*light+matte+.032*fleck;
    float broad=pow(max(0.,dot(N,normalize(V+L))),8.);
    float highlight=.019+.067*broad+.041*spec+.041*panel+.111*edgeLight;
    float recess=channel*(style==4.?.177:.47);
    finishColor=(tint*diffuse+highlight*(1.+.28*bead)+.013*rail)*(1.-recess);
    finishColor+=(.093*polish+.047*spec)*rail;
    finishColor+=softFinish(N,V,.84,.35*bead+.17*micro)*(.68-.34*channel);
  }
  if(style<3.||clothBand){
    float holes=1.-smoothstep(.14,.42,hole);
    finishColor*=1.-seam*(.59*holes+.34*trough);
    finishColor+=seam*.034*band(hole,.42,.05,.1)*max(.17,light);
  }
  float lining=1.-smoothstep(.18,.413,edge);
  vec3 edgePaint=tint*(.49+.19*light)+.015+.076*spec+.022*fleck;
  if(style<3.)edgePaint+=.061*polish+.027*noiseAt(vec2(edge*.112,t.y*.005));
  vec3 color=mix(finishColor,edgePaint,lining);
  color*=1.-.59*layoutUV.w;
  float shadow=.63+.37*smoothstep(-.71,2.1,min(y+1.55-1.5*sq(t.x/10.),edge+max(0.,y-3.6)));
  if(layoutUV.z>0.){
    vec2 gap=abs(keeperBounds.xy-y)-keeperBounds.zw;
    float shade=1.-smoothstep(-1.28,1.48,min(gap.x,gap.y));
    if(localLight)shade*=.47;
    shadow*=1.-shade*mix(.26,.49,underside);
  }
  gl_FragColor=vec4(color*shadow*contact(),1.);
}`

const threadShader = `
void main(){
  vec3 N=normalize(n);
  vec3 L=keyRay(normalize(vec3(-.65,.64,.52)));
  float angle=st.x*5.2+st.y*3.+.086*noiseAt(p.xy*.012);
  float twist=cos(angle*6.283185)*(1.-smoothstep(.19,.55,fwidth(angle)));
  float grain=noiseAt(vec2(st.x*.183,st.y*.032));
  float groove=pow(.5-.5*twist,3.);
  float fiber=noiseAt(vec2(angle*.013,st.x*.011));
  float slope=.814+.29*dot(N,L)+.074*twist-.231*groove+.106*grain+.147*fiber;
  float shine=pow(max(0.,dot(normalize(L+normalize(eye)),N)),19.)*(1.+.54*twist);
  float end=smoothstep(.005,.155,min(st.x,1.-st.x));
  gl_FragColor=vec4((tint*slope+.107*shine)*(.46+.54*end)*contact(),1.);
}`

const clearance = 0.15
export function moldedSeat(shape: Design['shape'], delta: number, scale = bandScale(shape, 39 + 2 * delta)) {
  const offset = extension(shape) + clearance + delta
  return (x: number) => shoulderY(shape, x * scale, delta) - offset + 0.162
}

const barZ = -2.64

export function springTip(gap: number) {
  const compression = MathUtils.smootherstep(gap, 0, 0.14) * (1 - MathUtils.smootherstep(gap, 3.05, 3.88))
  return 10.46 - 0.49 * compression
}

function springBar(half: Group, sign: number, mat: CaseMaterials) {
  const pin = group(half, 0, sign * barY, barZ)
  pin.rotation.y = Math.PI / 2
  disk(pin, mat.brushed, 0.605, -9.85, 19.7, 0.045, 32)
  const tips = [-1, 1].map((side) => {
    const end = group(pin)
    end.scale.z = side
    lathe(
      end,
      mat.mirror,
      [
        [0.37, -0.87],
        [0.37, -0.56],
        [0.48, -0.54],
        [0.48, -0.48],
        [0.34, -0.43],
        [0.34, -0.33],
        [0.265, -0.29],
        [0.265, -0.048],
        [0.219, 0],
        [0, 0],
      ],
      32,
      0.45,
    )
    return { end, side }
  })
  return (distance: number, fold: number) => {
    const tip = springTip(distance)
    for (const { end, side } of tips) end.position.z = side * tip
    const angle = -(0.009 + 0.035 * fold) * distance
    half.rotation.x = sign * angle
    half.position.y = sign * (distance + barY * (1 - Math.cos(angle)) + barZ * Math.sin(angle))
    half.position.z = barZ * (1 - Math.cos(angle)) - barY * Math.sin(angle)
  }
}

export function buildStrap(band: Group, mat: CaseMaterials) {
  const top = group(band),
    bottom = group(band)
  const root = group(top)
  const lower = group(bottom)
  const setUpper = springBar(top, 1, mat)
  const setLower = springBar(bottom, -1, mat)
  function pairs<K extends string>(limit: number) {
    type Halves = { upper: Group; lower: Group }
    type Pair = Halves & { key: K; fit: string }
    const cache = new Map<K, Pair>()
    let active: Pair | undefined
    function discard(pair: Pair) {
      cache.delete(pair.key)
      const meshes = new Set<BufferGeometry>()
      for (const half of [pair.upper, pair.lower])
        half.traverse((part) => {
          if (part instanceof Mesh) meshes.add(part.geometry as BufferGeometry)
        })
      for (const mesh of meshes) mesh.dispose()
    }
    return (...[key, fit, create]: [] | [K, string, () => Halves]) => {
      if (active?.key === key && active?.fit === fit) return active
      active?.upper.removeFromParent()
      active?.lower.removeFromParent()
      if (active && !limit) discard(active)
      active = undefined
      if (key === undefined || fit === undefined || !create) return undefined
      const existing = cache.get(key)
      if (existing && existing.fit !== fit) discard(existing)
      active = cache.get(key)
      if (!active) {
        const { upper, lower } = create()
        for (const half of [upper, lower])
          half.traverse((part) => {
            if (part instanceof Mesh) part.layers.enable(1)
          })
        lower.rotation.z = Math.PI
        active = { key, fit, upper, lower }
      }
      if (limit) {
        cache.delete(key)
        cache.set(key, active)
        const oldest = cache.values().next().value
        if (oldest && cache.size > limit) discard(oldest)
      }
      top.add(active.upper)
      bottom.add(active.lower)
      return active
    }
  }
  const mountEnd = pairs<string>(0)
  const mountChain = pairs<Bracelet>(5)
  let upperGap = 0,
    lowerGap = 0,
    compact = 0,
    fitOffset = clearance
  let current: ReturnType<typeof mountChain>
  let lastFlex = NaN
  function align() {
    setUpper(upperGap, compact)
    setLower(lowerGap, compact)
    top.position.y += fitOffset
    bottom.position.y -= fitOffset
  }
  const leather = surface(shader, skins.espresso)
  leather.mat.defines.STRAP = 1
  const thread = surface(threadShader, skins.espresso)
  function softKey(design: Design, sign: number) {
    const { band, shape, caliber, size } = design
    const molded = band === 'tide' || band === 'reef'
    return [
      dimensions(caliber).family,
      band === 'wrap',
      molded ? shape : '',
      molded || band === 'wrap' ? size : '',
      endScale(caliber, size, shape),
      sign === 1 && buckleStyle(design) === 'deployant',
    ].join('-')
  }
  const lengths = ([1, -1] as const).map((sign) => {
    const strap = sign > 0 ? root : lower
    const seam = new Mesh(saddleStitches(sign), thread.mat)
    const strip = new Mesh(strapSection(sign), leather.mat)
    strip.name = sign > 0 ? 'short strap' : 'long strap'
    strap.add(strip, seam)
    return { strip, sign, seam, key: softKey(original, sign) }
  })
  const keeper = surface(
    grainShader +
      `
  void main() {
    vec3 N=normalize(n),V=normalize(eye);
    vec3 L=keyRay(normalize(vec3(-.7,.55,.5)));
    bool rubber=style==4.||style==6.||style==7.;
    vec2 t=rubber?p.xz:vec2(st.y,p.z);
    float scale=length(fwidth(t));
    float edge=st.x-abs(p.z);
    float fleck=noiseAt(t*.086);
    float nap=noiseAt(t*.017);
    float bloom=noiseAt(t*.0031+.0015*nap);
    float wear=noiseAt(t*vec2(.0021,.0171)+.003*bloom);
    float h=.0032*fleck+.005*nap;
    if(!rubber)h+=.14*(1.-sq(p.z/st.x))+.005*bloom;
    float shade=.123*fleck+.142*nap+.121*bloom+.044*wear;
    float textureGrip=.41*fleck+.41*nap+.38*bloom;
    float gloss=.087;
    if(style<=2.){
      float groove=band(edge,.33,.043,.061);
      float lip=band(edge,.426,.029,.053);
      float fade=1.-smoothstep(.13,.38,scale);
      vec4 grain=skin(t*vec2(2.31,3.28),fade);
      float pores=grain.w;
      h+=.004*grain.x-.017*groove-.008*pores+.009*wear;
      shade-=.18*pores+.095*(1.-smoothstep(.17,.45,edge));
      textureGrip+=.62*grain.x-.52*pores+.55*wear;
      shade+=.064*grain.x-.16*groove+.063*lip-.3*(1.-smoothstep(.02,.17,edge));
      if(style==1.){
        float scaleEdge=abs(fract(t.x*.175+.031*sin(t.y*1.4)+.039*bloom+.013*nap+.17*sin(t.x*.75))-.5);
        float valley=1.-smoothstep(.004,.051,scaleEdge);
        h-=.047*valley;
        shade-=.22*valley;
        textureGrip-=.71*valley;
        gloss=.17-.091*valley;
      }
      if(style==2.) {shade+=.22*nap;gloss=.035;}
    }else if(style==3.||style==5.){
      Weave weave=cloth(t,vec2(fleck,nap),edge*2.5,scale,style==5.);
      shade+=weave.shade+.12*weave.height;
      textureGrip+=weave.shade+.21*weave.warp;
      h+=weave.height;
      gloss=style==3.?.04:.09;
    }else if(style==8.){
      gloss=.19+.041*cos(36.*p.x);
      shade+=.073*sin(29.*p.z);
    }else { gloss=.073;shade*=.41;h*=.74; }
    N=relief(N,h);
    float light=.663+.431*dot(N,L);
    float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float shine=pow(max(0.,dot(N,normalize(L+V))),21.);
    float sheen=style==1.?.31:style==0.?.58:rubber?.79:.95;
    vec3 base=tint*(light+shade);
    vec3 coat=softFinish(N,V,sheen,textureGrip);
    if(style==2.||style==3.)coat*=.33;
    if(rubber)coat*=.72;
    gl_FragColor=vec4(contact()*(base+coat+.079*rim+gloss*shine+.011+.023*fleck),1.);
  }`,
    skins.espresso,
  )
  const hardware = strapHardware(root, mat, keeper.mat)
  leather.mat.uniforms.keeperBounds = { value: hardware.bounds }
  hardware.change(original, strapFit(original))
  return {
    buckle: hardware.buckle,
    separate(upper: number, lower: number, fold = 0) {
      hardware.separate(upper)
      compact = fold
      upperGap = upper
      lowerGap = lower
      lastFlex = NaN
      align()
    },
    bend(gravity: number) {
      if (!current || Math.abs(lastFlex - gravity) < 0.0001) return false
      lastFlex = gravity
      articulate(current.upper, current.key, gravity + 0.013 * upperGap)
      articulate(current.lower, current.key, gravity + 0.013 * lowerGap)
      return true
    },
    change(design: Design) {
      const { band, strap: skin, shape, hide, seam, size, caliber } = design
      const width = frameWidth(caliber, size)
      const delta = (width - 39) / 2
      const span = endScale(caliber, size, shape)
      top.scale.x = bottom.scale.x = span
      fitOffset = clearance + extension(shape) + delta
      const metalBand = isBracelet(band)
      if (!metalBand) {
        const fit = strapFit(design)
        const molded = band === 'tide' || band === 'reef'
        const seat = molded ? moldedSeat(shape, delta, span) : undefined
        const slot = buckleStyle(design) !== 'deployant'
        for (const half of lengths) {
          const { strip, sign, seam } = half
          seam.visible = hasStitching(band)
          const key = softKey(design, sign)
          if (key === half.key) continue
          half.key = key
          strip.geometry.dispose()
          seam.geometry.dispose()
          strip.geometry = strapSection(sign, seat, fit, slot)
          seam.geometry = saddleStitches(sign, fit)
        }
        hardware.change(design, fit)
      }
      thread.uniforms.tint.value.fromArray(
        seam === 'tone' ? skins[skin].map((c) => c * 1.13 + 0.069) : [0.882, 0.811, 0.666],
      )
      const fit = [dimensions(caliber).family, band === 'bangle' ? fitOffset : 0].join('-')
      if (band !== current?.key || fit !== current.fit) lastFlex = NaN
      if (metalBand)
        mountEnd([shape, width, span, band].join('-'), fit, () => {
          const upper = endLink(top, mat, moldedSeat(shape, delta, span), band)
          return { upper, lower: upper.clone() }
        })
      else mountEnd()
      current = metalBand
        ? mountChain(band, fit, () => braceletPair(top, mat, band, caliber, fitOffset))
        : mountChain()
      leather.uniforms.style.value = metalBand
        ? 0
        : band === 'leather' || band === 'wrap'
          ? { calf: 0, croc: 1, suede: 2 }[hide]
          : { textile: 3, rubber: 4, sail: 5, tide: 6, reef: 7, silk: 8 }[band]
      keeper.uniforms.style.value = leather.uniforms.style.value
      align()
      root.visible = lower.visible = !metalBand
      for (const material of [leather, keeper]) material.uniforms.tint.value.fromArray(skins[skin])
    },
  }
}
