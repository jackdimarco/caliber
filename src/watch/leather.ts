import { articulate, bracelet, endLink } from './bracelet.ts'
import { type BufferGeometry, type Group, MathUtils, Mesh } from 'three'
import { disk, extrude, group, polygon, polishedEdge, lathe } from './geometry.ts'
import { frameWidth, endScale } from '../sizing.ts'
import { bandScale, hasStitching, isBracelet } from '../design.ts'
import type { Design, Bracelet } from '../design.ts'
import type { CaseMaterials } from './surface.ts'
import { extension, shoulderY } from './case.ts'
import {
  buckleAt,
  curve,
  strapSection,
  saddleStitches,
  stitchPitch,
  stitchStart,
  stitchEnd,
  extraTurn,
  edgeInset,
} from './strap.ts'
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

const shader = `
uniform float style;
uniform float tour;

vec2 cell(vec2 v) {
  vec3 p=fract(v.xyx*vec3(.1031,.1030,.0973));
  p+=dot(p,p.yzx+33.33);
  return fract((p.xx+p.yz)*p.zy);
}
vec4 skin(vec2 uv,float cutoff){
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
  float width=.173+.085*seed;
  float edge=clamp((second-first)/(.004+2.*width*spacing),0.,1.);
  float height=edge*edge*(3.-2.*edge);
  vec2 slope=(a-b)/spacing*(6.*edge*(1.-edge)/width);
  float pore=(1.-smoothstep(.0007,.011,first))*smoothstep(.33,.57,seed);
  return vec4((height-.55)*cutoff,slope*cutoff,pore*cutoff*cutoff);
}
vec3 relief(vec3 N, float h) {
  vec3 dx=-dFdx(eye), dy=-dFdy(eye);
  vec3 r=cross(dy,N), s=cross(N,dx);
  float det=dot(dx,r);
  vec3 g=sign(det)*(dFdx(h)*r+dFdy(h)*s);
  return normalize(N-g/max(max(abs(det),.00000001),length(g)*1.9));
}
void main(){
  vec2 t = vec2(p.x, st.x);
  float y = ${curve.toFixed(2)}*atan(abs(p.y)-20.68,p.z+${(curve + 2.64).toFixed(3)});
  bool longEnd=tour>0.&&(p.y<0.||abs(st.x)>78.);
  if(longEnd){
    y=mix(y,abs(st.x),smoothstep(8.,21.,abs(st.x)));
    float bend=(y-32.)/54.;
    t.x-=tour*smoothstep(0.,2.25,bend)*(1.-smoothstep(5.66,7.22,bend));
  }
  float edge = st.y;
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
    vec2 uv=skew*vec2(1.41,2.13)+.44*warp+.034*pores;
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
  float trough=band(edge-.157*(stitch-.5),${edgeInset.toFixed(3)},.124,.124);
  float last=p.y<0.?${stitchEnd(-1).toFixed(3)}:${stitchEnd(1).toFixed(3)};
  float additional=longEnd?${extraTurn.toFixed(4)}:0.;
  last+=additional;
  float seam=smoothstep(.39,.814,y)*(1.-smoothstep(last,last+.29,y));
  float bore = length(vec2(t.x, mod(y-additional-47.,6.)-3.));
  bool perforated = y>47.+additional && y<83.+additional && p.y<0.;
  float wrinkle=noiseAt(vec2(t.x*.0025,t.y*.03+.002*abs(t.x)+.004*warp.x));
  float burnish=band(edge,.53,.15,.11)+.64*band(edge,${edgeInset.toFixed(3)},.38,.26);
  float reliefHeight=.002*micro+.008*bloom+.009*fold*wrinkle;
  float pigment=.091*grain+.059*micro+.042*fleck+.046*pores+dye+.085*figure-.173*follicle;
  float gloss=.131+.038*bloom+.033*fold+.022*burnish+.026*grain;
  if(style==1.){
    vec2 q=vec2(t.x*(.098+.00044*sq(t.x)),t.y*.22);
    q.y+=.049*sin(q.x*3.1)+.004*micro+.076*sin(q.x*1.83+q.y*2.4)+.014*warp.x;
    float row=floor(q.y);
    q.x+=cell(vec2(row,3.)).x*.57+.002*micro+.031*sin(q.y*4.+q.x*7.3)+.013*warp.y;
    vec2 u=abs(fract(q)-.5);
    vec2 scale=cell(floor(q));
    float power=3.92+1.8*scale.y;
    float tile=pow(pow(u.x,power)+pow(u.y,power),1./power);
    float channel=smoothstep(.402,.494,tile);
    float furrow=smoothstep(.463,.5,tile);
    float ridge=band(tile,.402,.013,.049);
    float middle=1.-smoothstep(.025,.487,tile);
    float creaseLine=noiseAt(vec2(q.x*.006,q.y*.04));
    reliefHeight=.48*reliefHeight+.087*(1.-channel)+.113*middle+.009*ridge-.017*furrow;
    slope*=.39+.45*channel;
    pigment=.61*pigment+.174*(scale.x-.5)-.281*channel-.21*furrow-.038*middle+.09*ridge;
    pigment+=.056*creaseLine+.082*channel*micro;
    gloss=.18-.133*channel+.057*ridge+.058*scale.y;
  }
  if(style==2.)reliefHeight=.002*pores+.012*bloom+.006*micro;
  if(style>=3.)reliefHeight=.001*fleck;
  reliefHeight=mix(reliefHeight,.005*pores+.004*fleck+.009*micro,underside);
  float tread=0.;
  if(style==7.){
    vec2 tile=vec2(t.x*.368,y*.523+.008*sq(t.x));
    vec2 local=abs(fract(tile+.5)-.5)-vec2(.344,.32);
    float dist=length(max(local,0.))+min(0.,max(local.x,local.y));
    float groove=smoothstep(.047,.113,dist);
    tread=max(band(edge,1.12,.071,.075),groove*smoothstep(1.19,1.4,edge))*smoothstep(.15,.97,y);
    reliefHeight=.005*micro+.004*fleck-.123*tread;
  }else if(style==6.){
    vec2 panel=vec2(abs(t.x)-.94,t.y-.221*abs(t.x));
    float aisle=1.-smoothstep(.87,1.25,edge);
    float shoulder=band(edge,1.183,.102,.07);
    float row=abs(fract(panel.y/3.12)-.5)*3.12;
    float lug=(1.-smoothstep(.04,.22,row))*(1.-aisle);
    float groove=band(abs(t.x),3.661,.068,.099)*smoothstep(.31,1.29,row);
    tread=max(max(lug,shoulder),groove)*smoothstep(.46,1.01,y);
    reliefHeight=.0028*fleck-.14*tread+.024*aisle;
  }else if(style==4.){
    float flutes=sin(t.y*8.26);
    reliefHeight=.034*flutes*smoothstep(1.88,2.08,edge)-.073*band(edge,1.91,.091,.064);
  }else{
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
    slope+=vec2(nap,grainBreak)*.087+.048*vec2(pores,fleck);
    slope*=(1.-underside)*smoothstep(.16,.63,edge)*(1.-.35*burnish);
    N=normalize(N-across*slope.x-sign(p.y)*along*slope.y);
  }
  float light=dot(N,L);
  float spec=pow(max(0.,dot(normalize(L+V),N)),24.);
  float edgeLight=pow(1.-max(0.,dot(N,V)),3.);
  vec3 R=reflect(-V,N);
  float panel=smoothstep(.36,.78,dot(R,keyRay(normalize(vec3(-.68,.63,.4)))));
  vec3 leather=tint*(.826+.258*light+pigment-.21*crease);
  float polish=pow(max(0.,dot(N,normalize(L+V))),93.);
  float rim=band(edge,.497,.035,.043);
  leather*=.992+.073*grainBreak*fold+.11*rim-.08*burnish+.053*fold*wrinkle;
  leather+=vec3(.95,.938,.92)*(.012+.017*light+gloss*(.31*panel+.83*spec+.61*edgeLight+.83*polish));
  leather+=vec3(.98,.86,.71)*(.026*fold+.018*rim)*max(.0,light);
  if(style==2.) {
    vec2 flow=vec2(.0016*figure+.00027*micro,.0031*bloom);
    float fiber=noiseAt(t*vec2(.157,.023)+flow)+.73*noiseAt(t*vec2(.249,.029)-flow);
    vec3 pile=normalize(N+.412*along*(bloom+figure)+across*(.223*micro+.18*nap));
    float sheen=pow(1.-clamp(dot(V,pile),0.,1.),2.);
    float shade=.807+.307*light+.191*micro+.192*fleck+.134*figure+.116*bloom-.164*crease;
    leather=tint*shade+(.18*tint+.047)*(fiber+.6*nap)+.036+.048*light;
    leather+=(.159*tint+.094)*sheen*(1.+.46*fiber);
  }
  if(style==3.||style==5.){
    vec2 threadGrid = style==3.?t*vec2(2.64,3.29):mat2(2.8,2.8,-2.8,2.8)*t;
    vec2 twill=sin(threadGrid*6.283);
    float warp=sin(3.14159*threadGrid.x)*sin(3.14159*threadGrid.y);
    float weave=mix(twill.x,twill.y,smoothstep(-.18,.18,warp));
    float aa=1.-smoothstep(.32,.94,max(fwidth(threadGrid.x),fwidth(threadGrid.y)));
    leather=tint*(.71+.29*light+aa*(.172*weave+.081*warp)+.146*fleck-.24*crease)+.039+.038*spec;
    float selvedge=1.-smoothstep(1.76,2.04,edge);
    float braid=sin(threadGrid.x*3.14+threadGrid.y*6.283);
    leather*=1.-selvedge*(.11-.08*braid*aa)-.23*band(edge,1.94,.067,.106);
    leather+=.043*band(edge,2.076,.046,.071)*(.61+.39*light);
    if(style==5.) leather+=.062*pow(max(0.,dot(normalize(L+normalize(eye)),N)),8.);
  }
  vec3 backing=mix(vec3(.61,.415,.264),vec3(.816,.678,.494),.14*micro+.46+.52*tint.r);
  leather=mix(leather,backing*(.762+.269*light+.142*micro+.281*fleck+.107*pores-.12*crease),underside);
  if(style<3.){
    leather*=1.-.446*band(joint,.0,.033,.06);
    leather+=.052*band(joint,.12,.036,.054);
    float wax=band(edge,.72,.21,.26);
    float creaseFold=fold*band(t.y+.19*bloom,2.05,.18,.27);
    float patina=.043*noiseAt(skew*.0021)+.031*figure-.092*wax-.053*creaseFold;
    leather*=1.+patina*(1.-underside);
    float grazing=pow(clamp(1.-abs(dot(V,N)),0.,1.),3.);
    float silk=pow(clamp(dot(R,keyRay(normalize(vec3(.27,-.68,.68)))),0.,1.),8.);
    leather+=vec3(1.,.96,.9)*(.047+.074*wax)*(.57*silk+grazing)*(.94+.24*micro);
  }
  if(style==8.){
    vec3 H=normalize(L+V);
    float strand=dot(normalize(across+.017*micro*N),H);
    float specular=pow(max(.0,1.-strand*strand),41.);
    float threads=sin(t.x*32.+t.y*.21)*(1.-smoothstep(.042,.19,fwidth(t.x)));
    float woven=noiseAt(t*vec2(.19,.004))+.48*threads;
    leather=tint*(.63+.36*light+.16*woven-.17*crease)+(.18*tint+.15)*specular*(1.+.46*woven)+.084*edgeLight;
  }else if(style>=6.){
    float shine=pow(max(0.,dot(N,normalize(V+L))),9.);
    float grain=.018*micro+.012*pores+.006*fleck;
    float glossLine=pow(max(0.,dot(N,normalize(V+L))),51.);
    float flank=band(edge,.764,.242,.299);
    leather=(tint*(.772+.32*light+.067*fleck)+.098*shine+.062*edgeLight+.019+grain)*(1.-.519*tread);
    leather+=(.075*glossLine+.021*flank+.027*band(edge,1.364,.05,.08))*(1.-tread);
  }else if(style==4.){
    float inside=smoothstep(1.84,2.06,edge);
    float rib=sin(t.y*8.26);
    float face=.84+.19*light+.065*fleck-.24*band(edge,1.9,.09,.061)+inside*(.054*rib-.085);
    leather=tint*face+(.024+.047*spec)*(.6+light)+.046*band(edge,2.02,.072,.032);
  }else{
    float holes=1.-smoothstep(.08,.29,hole);
    leather*=1.-seam*(.59*holes+.34*trough);
    leather+=seam*.034*band(hole,.272,.04,.082)*max(.17,light);
  }
  float lining=1.-smoothstep(.18,.413,edge);
  vec3 edgePaint=tint*(.49+.19*light)+.015+.076*spec+.022*fleck;
  if(style<3.)edgePaint+=.061*polish+.027*noiseAt(vec2(edge*.112,t.y*.005));
  vec3 color=mix(leather,edgePaint,lining);
  if(perforated && bore<.76) discard;
  if(perforated) color*=.29+.71*smoothstep(.77,.98,bore);
  float shadow=.63+.37*smoothstep(-.71,2.1,min(y+1.55-1.5*sq(t.x/10.),edge+max(0.,y-3.6)));
  gl_FragColor=vec4(color*shadow*contact(),1.);
}`

const threadShader = `
void main(){
  vec3 N=normalize(n);
  vec3 L=keyRay(normalize(vec3(-.65,.64,.52)));
  float angle=st.x*6.39+st.y*3.+.086*noiseAt(p.xy*.012);
  float twist=cos(angle*6.283185)*(1.-smoothstep(.19,.55,fwidth(angle)));
  float grain=noiseAt(vec2(st.x*.183,st.y*.032));
  float groove=pow(.5-.5*twist,3.);
  float fiber=noiseAt(vec2(angle*.013,st.x*.011));
  float slope=.814+.29*dot(N,L)+.074*twist-.231*groove+.106*grain+.147*fiber;
  float shine=pow(max(0.,dot(normalize(L+normalize(eye)),N)),19.)*(1.+.54*twist);
  float end=smoothstep(.005,.155,min(st.x,1.-st.x));
  gl_FragColor=vec4((tint*slope+.107*shine)*(.46+.54*end)*contact(),1.);
}`

function fit(parent: Group, distance: number, radius = curve) {
  const theta = distance / radius
  const piece = group(parent, 0, 20.68 + radius * Math.sin(theta), -2.64 - radius * (1 - Math.cos(theta)))
  piece.rotation.x = -theta
  return piece
}

function buckle(root: Group, mat: CaseMaterials) {
  const end = fit(root, buckleAt)
  const bar = disk(end, mat.mirror, 0.78, -9.3, 18.6, 0.1, 32)
  bar.rotation.y = Math.PI / 2
  polishedEdge(
    extrude(
      end,
      mat.mirror,
      polygon([
        [-9.92, -0.28],
        [-9.31, -0.84],
        [-8.84, -0.68],
        [-8.76, 8.73],
        [-7.02, 9.68],
        [7.02, 9.68],
        [8.76, 8.73],
        [8.84, -0.68],
        [9.31, -0.84],
        [9.92, -0.28],
        [9.92, 9.94],
        [8.13, 11.85],
        [0, 12.43],
        [-8.13, 11.85],
        [-9.92, 9.94],
      ]),
      -0.79,
      1.74,
      0.248,
      12,
      4,
    ),
  )
  polishedEdge(
    extrude(
      end,
      mat.brushed,
      polygon([
        [-0.51, 0],
        [-0.4, 11.47],
        [0.4, 11.47],
        [0.51, 0],
      ]),
      -0.3,
      1.21,
      0.161,
      12,
      4,
    ),
  ).rotation.x = 0.132
}

const clearance = 0.15
export function moldedSeat(shape: Design['shape'], delta: number, scale = bandScale(shape, 39 + 2 * delta)) {
  const offset = extension(shape) + clearance + delta
  return (x: number) => shoulderY(shape, x * scale, delta) - offset + 0.162
}

const barY = 20.9,
  barZ = -2.64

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
  function pairs<K extends string>(reuse: boolean) {
    type Pair = { key: K; upper: Group; lower: Group }
    const cache = new Map<K, Pair>()
    let active: Pair | undefined
    return (...[key, create]: [] | [K, (key: K) => Group]) => {
      if (active?.key === key) return active
      active?.upper.removeFromParent()
      active?.lower.removeFromParent()
      if (active && !reuse) {
        active.upper.traverse((part) => {
          if (part instanceof Mesh) (part.geometry as BufferGeometry).dispose()
        })
      }
      active = undefined
      if (key === undefined || !create) return undefined
      active = cache.get(key)
      if (!active) {
        const upper = create(key)
        upper.traverse((part) => {
          if (part instanceof Mesh) part.layers.enable(1)
        })
        const lower = upper.clone()
        lower.rotation.z = Math.PI
        active = { key, upper, lower }
        if (reuse) cache.set(key, active)
      }
      top.add(active.upper)
      bottom.add(active.lower)
      return active
    }
  }
  const mountEnd = pairs<string>(false)
  const mountChain = pairs<Bracelet>(true)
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
  const tour = { value: 0 }
  leather.mat.uniforms.tour = tour
  const thread = surface(threadShader, skins.espresso)
  const lengths = ([1, -1] as const).map((sign) => {
    const strap = sign > 0 ? root : lower
    const seam = new Mesh(saddleStitches(sign), thread.mat)
    const standard = strapSection(sign)
    const strip = new Mesh(standard, leather.mat)
    strap.add(strip, seam)
    return { strip, sign, seam, standard, straight: seam.geometry }
  })
  let lastSeat = ''
  buckle(root, mat)
  const keeper = surface(
    `
  void main() {
    vec3 N=normalize(n), V=normalize(eye);
    vec3 L=keyRay(normalize(vec3(-.7,.55,.5)));
    float light=.85+.31*dot(N,L);
    float fleck=noiseAt(p.xy*.071+.13*p.z);
    float nap=noiseAt(p.xz*vec2(.013,.042));
    float shine=pow(max(0.,dot(N,normalize(L+V))),17.);
    float wax=band(abs(p.z),1.58,.082,.124);
    float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
    vec3 base=tint*(light+.17*fleck+.18*nap-.25*wax);
    gl_FragColor=vec4(contact()*(base+.078*rim+.134*shine+.021+.021*fleck),1.);
  }`,
    skins.espresso,
  )
  for (const distance of [51, 59]) {
    const loop = fit(root, distance)
    const band = polygon([
      [-9.09, -2.32],
      [9.09, -2.32],
      [9.09, 4.66],
      [-9.09, 4.66],
    ])
    band.holes.push(
      polygon([
        [-8.6, -1.7],
        [-8.6, 4.08],
        [8.6, 4.08],
        [8.6, -1.7],
      ]),
    )
    polishedEdge(extrude(loop, keeper.mat, band, -1.68, 3.36, 0.215, 12, 6)).rotation.x = Math.PI / 2
  }
  return {
    separate(upper: number, lower: number, fold = 0) {
      compact = fold
      upperGap = upper
      lowerGap = lower
      lastFlex = NaN
      align()
    },
    bend(gravity: number) {
      if (!current || Math.abs(lastFlex - gravity) < 0.0001) return
      lastFlex = gravity
      articulate(current.upper, current.key, gravity + 0.013 * upperGap)
      articulate(current.lower, current.key, gravity + 0.013 * lowerGap)
    },
    change({ band, strap: skin, shape, hide, seam, size, caliber }: Design) {
      const width = frameWidth(caliber, size)
      const delta = (width - 39) / 2
      const span = endScale(caliber, size, shape)
      top.scale.x = bottom.scale.x = span
      fitOffset = clearance + extension(shape) + delta
      tour.value = band === 'wrap' ? width / (2 * span) + 14.25 : 0
      const seat =
        band === 'wrap'
          ? 'wrap-' + String(tour.value)
          : band === 'tide' || band === 'reef'
            ? [shape, width, span].join('-')
            : ''
      for (const { strip, sign, seam, standard, straight } of lengths) {
        seam.visible = hasStitching(band)
        if (lastSeat === seat) continue
        if (strip.geometry !== standard) strip.geometry.dispose()
        if (seam.geometry !== straight) seam.geometry.dispose()
        const wrap = sign === -1 ? tour.value : 0
        seam.geometry = wrap ? saddleStitches(sign, wrap) : straight
        strip.geometry = wrap
          ? strapSection(sign, undefined, wrap)
          : seat && band !== 'wrap'
            ? strapSection(sign, moldedSeat(shape, delta, span))
            : standard
      }
      lastSeat = seat
      thread.uniforms.tint.value.fromArray(
        seam === 'tone'
          ? skins[skin].map((c) => c * 1.13 + 0.069)
          : seam === 'cream'
            ? [0.882, 0.811, 0.666]
            : [0.931, 0.344, 0.088],
      )
      const metalBand = isBracelet(band)
      if (band !== current?.key) lastFlex = NaN
      if (metalBand)
        mountEnd([shape, width, span, band].join('-'), () =>
          endLink(top, mat, moldedSeat(shape, delta, span), band),
        )
      else mountEnd()
      current = metalBand ? mountChain(band, (kind) => bracelet(top, mat, kind)) : mountChain()
      leather.uniforms.style.value = metalBand
        ? 0
        : band === 'leather' || band === 'wrap'
          ? { calf: 0, croc: 1, suede: 2 }[hide]
          : { textile: 3, rubber: 4, sail: 5, tide: 6, reef: 7, silk: 8 }[band]
      align()
      root.visible = lower.visible = !metalBand
      for (const material of [leather, keeper]) material.uniforms.tint.value.fromArray(skins[skin])
    },
  }
}
