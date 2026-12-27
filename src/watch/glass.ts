import { FramebufferTexture, LinearFilter, MathUtils, Vector2 } from 'three'
import type { Group, WebGLRenderer } from 'three'
import { outlineMetric, profiles, reshape } from './outline.ts'
import type { Design, Outline } from '../design.ts'
import { lathe } from './geometry.ts'
import type { Point } from './geometry.ts'
import { reflections, surface } from './surface.ts'

const optics =
  reflections +
  outlineMetric +
  `
uniform sampler2D sceneColor;
uniform mat4 projectionMatrix;
uniform float style;
uniform float coverage;
uniform bool exposed;
vec3 interference(float top, float bottom, vec3 phase){
  vec3 crossTerm=2.*top*bottom*phase;
  return (top*top+bottom*bottom+crossTerm)/(1.+sq(top*bottom)+crossTerm);
}
vec3 antiReflection(float cosine){
  float filmIndex=1.38, sapphire=1./.569;
  float sin2=1.-cosine*cosine;
  float film=sqrt(1.-sin2/sq(filmIndex));
  float substrate=sqrt(1.-sin2/sq(sapphire));
  vec3 phase=cos(12.56637*filmIndex*108.*film/vec3(632.,543.,458.));
  float rs=(cosine-filmIndex*film)/(cosine+filmIndex*film);
  float ss=(filmIndex*film-sapphire*substrate)/(filmIndex*film+sapphire*substrate);
  float rp=(filmIndex*cosine-film)/(filmIndex*cosine+film);
  float sp=(sapphire*film-filmIndex*substrate)/(sapphire*film+filmIndex*substrate);
  return .5*(interference(rs,ss,phase)+interference(rp,sp,phase));
}
vec2 slabOffset(vec3 V,vec3 normal,float thickness,vec2 scale){
  float cosine=clamp(dot(normal,V),0.,1.);
  float eta=.569;
  float inside=sqrt(1.-eta*eta*(1.-cosine*cosine));
  vec3 shift=-normal*thickness*(1.-eta*cosine/inside);
  return scale*(shift.xy-eye.xy*(shift.z/eye.z))/(eye.z-shift.z);
}
void main(){
  vec3 V=normalize(eye);
  vec3 axis=normalize(cross(right,up));
  if(!gl_FrontFacing&&!exposed)discard;
  float side=gl_FrontFacing?1.:-1.;
  axis*=side;
  vec3 N=normalize(n)*side;
  vec3 R=reflect(-V,N);
  float c=clamp(dot(V,N),0.,1.);
  float ratio=style<0.?length(p.xy)/14.73:dialRadius(p.xy)/16.96;
  float rim=smoothstep(.943,.999,ratio);
  float thickness=max(0.,p.z-(style<0.?-.38:1.95));
  vec2 frame=vec2(textureSize(sceneColor,0));
  vec2 uv=gl_FragCoord.xy/frame;
  vec2 scale=.5*projectionMatrix[1][1]*vec2(frame.y/frame.x,1.);
  float bevel=smoothstep(.862,.989,ratio);
  float facing=clamp(dot(axis,V),0.,1.);
  vec3 lensNormal=normalize(mix(N,axis,smoothstep(.87,.974,ratio)));
  float through=smoothstep(.12,.64,facing)*(1.-smoothstep(.73,1.,ratio));
  vec2 off=slabOffset(V,lensNormal,thickness,scale)*through;
  vec2 margin=min(uv,1.-uv)*frame;
  vec2 fadeEdges=smoothstep(vec2(0.),2.+2.*abs(off*frame),margin);
  off*=min(fadeEdges.x,fadeEdges.y);
  vec4 face=texture2D(sceneColor,uv+off);
  face.r=texture2D(sceneColor,uv+off*.996).r;
  face.b=texture2D(sceneColor,uv+off*1.006).b;
  if(rig.y<.4&&style>=0.){
    vec2 dir=samplingAxis();
    vec3 haze=vec3(0.);
    float span=projectionMatrix[1][1]*.5/max(1.,eye.z);
    for(int i=0;i<36;i++){
      float t=(float(i)+.5)/36.;
      float radius=.034+1.51*t*t;
      vec2 delta=dir*radius*span*vec2(frame.y/frame.x,1.);
      vec3 nearby=texture2D(sceneColor,uv+off+delta).rgb;
      haze+=nearby*smoothstep(.158,.461,nearby.g-nearby.r)*(.94-.79*t);
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
    }
    float emitter=smoothstep(.19,.56,face.g-face.r);
    face.rgb+=.019*haze*(1.-.91*emitter);
  }
  vec3 offset=(right*p.x+up*p.y)*.0107;
  vec3 outer=normalize(R+offset);
  vec3 inside=refract(-V,N,.569);
  vec3 secondary=refract(reflect(inside,axis),-N,1./.569);
  vec3 inner=normalize(secondary+offset+N*.0001);
  vec3 coating=antiReflection(c);
  float path=thickness/max(.52,-dot(axis,inside));
  float depth=smoothstep(.29,1.72,path);
  vec3 reflectivity=mix(vec3(.008,.013,.02),coating,.71);
  float ghost=softbox(inner,.024)*smoothstep(.2,.8,dot(secondary,secondary));
  float panel=softbox(outer,.013);
  float rear=style<0.?.38:1.;
  float light=studio(outer,.032);
  float edge=band(ratio,.978,.004,.005+fwidth(ratio));
  float skim=band(ratio,.961,.0017,.002+fwidth(ratio))*(.18+.82*light);
  float skirt=band(ratio,.994,.002,.004+fwidth(ratio));
  float caustic=band(ratio,.953+.009*facing,.005,.012+fwidth(ratio));
  float underside=band(ratio,.926+.025*facing,.0018,.006+fwidth(ratio));
  vec3 rimLight=vec3(.75,.857,1.)*(edge*.122+skirt*.155+rim*.071+skim*.093)*light;
  rimLight+=vec3(.67,.817,1.)*(.066*caustic+.051*underside)*(.41+.59*facing)*(.26+light);
  vec3 card=roomRay(outer);
  float fade=smoothstep(-.08,.43,card.z);
  float spread=min(.17,length(fwidth(card))*.5);
  float flag=dot(card.xy,vec2(.932,.362));
  float fill=band(flag,.807,.098,.053+spread)*(.2+.8*smoothstep(-.57,.44,card.y));
  float border=band(flag,.683,.012,.018+spread);
  float pane=dot(card.xy,vec2(-.727,.687));
  float line=band(pane,.848,.007,.011+spread)*smoothstep(.48,.975,pane+card.x*.095);
  float penumbra=band(pane,.914,.029,.067+spread);
  float horizon=pane-.18*card.x;
  float feather=smoothstep(.63,.92,horizon);
  float reflection=band(horizon,.81,.038,.061+spread);
  float rimArc=band(ratio,.956,.0031,.0046+fwidth(ratio));
  vec3 strip=vec3(.89,.954,1.)*panel+vec3(.39,.58,1.)*ghost*.216;
  strip+=fade*(vec3(.91,.92,.98)*(.51*fill+.094*border)+vec3(.63,.853,1.)*(.348*line+.69*penumbra));
  vec3 scatter=mix(reflectivity,vec3(dot(reflectivity,vec3(.24,.55,.21))),.48);
  float roll=clamp(1.-dot(axis,N),0.,1.);
  float bevelLight=softbox(normalize(outer+.22*axis),.054);
  float lip=rear*bevel*sqrt(roll)*(.26+.74*depth);
  vec3 energy=scatter*(light*light*.202+rear*strip*3.57);
  energy+=lip*vec3(.062,.108,.177)*(.41*light+.72*bevelLight);
  vec3 cool=vec3(.57,.765,1.);
  float glint=band(horizon,.785,.005,.014+spread);
  energy+=fade*rear*cool*(.011*feather+.006*reflection+.003*glint)*smoothstep(.21,.96,ratio);
  rimLight+=cool*rimArc*(.092+.21*feather)*(.4+.6*light);
  vec3 absorption=exp(-vec3(.031,.018,.009)*path*(.16+1.91*rim));
  vec3 transmission=absorption*(1.-reflectivity)*(1.-.18*rim-.012*(1.-facing));
  vec3 result=sqrt(max(vec3(0.),face.rgb*face.rgb*transmission+energy*sq(rig.y)));
  result+=rimLight*rig.y;
  result=min(result,.91)+.09*(1.-exp(-max(vec3(0.),result-.91)*11.11));
  float opaque=smoothstep(.21,.76,face.a);
  float glancing=clamp(dot(coating,vec3(.28,.52,.2)),0.,1.);
  float haze=clamp((.035+.36*glancing+.16*rim+.25*panel+.052*light)*rig.y,0.,.58);
  vec3 sheen=mix(vec3(.28,.34,.42),vec3(.61,.72,.86),min(1.,light+panel))+.13*rim;
  gl_FragColor=vec4(mix(sheen,result,opaque),coverage*mix(haze,1.,opaque));
}`

export function glazing(root: Group, back: Group) {
  let buffer = new FramebufferTexture(1, 1)
  const frame = { value: buffer }
  const form = new Vector2(2, 0)
  const size = new Vector2()
  const allocated = new Vector2(1, 1)
  const frontCoverage = { value: 1 }
  const rearCoverage = { value: 0 }
  const exposed = { value: false }
  function capture(renderer: WebGLRenderer) {
    renderer.getDrawingBufferSize(size)
    if (!allocated.equals(size)) {
      allocated.copy(size)
      buffer.dispose()
      buffer = new FramebufferTexture(size.x, size.y)
      buffer.magFilter = buffer.minFilter = LinearFilter
      frame.value = buffer
    }
    renderer.copyFramebufferToTexture(buffer)
  }
  function lens(parent: Group, profile: Point[], curve: number) {
    const { mat } = surface(optics, [1, 1, 1], curve, true)
    mat.uniforms.sceneColor = frame
    mat.uniforms.coverage = curve < 0 ? rearCoverage : frontCoverage
    mat.uniforms.exposed = exposed
    mat.uniforms.form = { value: curve < 0 ? new Vector2(2, 0) : form }
    mat.transparent = true
    mat.depthWrite = false
    mat.forceSinglePass = true
    const part = lathe(parent, mat, profile, 288, 0.24)
    part.renderOrder = 5
    part.onBeforeRender = capture
    return part
  }
  function front(sag: number, edge: number, fillet: number, curve: number) {
    const shoulder = 16.96 - fillet
    const slope = 2 * Math.atan(sag / shoulder)
    const curvature = (2 * sag) / (shoulder ** 2 + sag ** 2 + 2 * sag * fillet)
    const joinRadius = shoulder + fillet * Math.sin(slope)
    const joinHeight = edge - fillet * (1 - Math.cos(slope))
    const points: Point[] = [
      [16.96, 1.95],
      [16.96, edge - fillet],
    ]
    for (let i = 1; i <= 10; i++) {
      const t = (i / 10) * (Math.PI / 2 - slope)
      points.push([16.96 - fillet * (1 - Math.cos(t)), edge - fillet * (1 - Math.sin(t))])
    }
    for (let i = 1; i <= 32; i++) {
      const r = joinRadius * (1 - i / 32)
      const drop = (curvature * r * r) / (1 + Math.sqrt(1 - (r * curvature) ** 2))
      points.push([r, edge + sag - drop])
    }
    const part = lens(root, points, curve)
    const normal = part.geometry.getAttribute('normal')
    const positions = part.geometry.getAttribute('position')
    for (let i = 0; i < normal.count; i++) {
      if (positions.getZ(i) < joinHeight - 0.0001) continue
      const x = curvature * positions.getX(i)
      const y = curvature * positions.getY(i)
      normal.setXYZ(i, x, y, Math.sqrt(1 - x * x - y * y))
    }
    return { part, adjust: reshape(part.geometry) }
  }
  const lenses = {
    low: front(0, 2.29, 0.114, 0),
    dome: front(1.45, 2.4, 0.29, 1),
    box: front(0.62, 4.1, 0.9, 2),
  }
  const rear = lens(
    back,
    [
      [14.73, -0.38],
      [14.73, -0.235],
      [14.66, -0.19],
      [0, -0.19],
    ],
    -1,
  )
  function fit(glass: Design['glass'], shape: Outline = 'circle') {
    const { power, rise } = profiles[shape]
    form.set(power, rise)
    lenses[glass].adjust(shape)
    for (const [name, { part }] of Object.entries(lenses)) part.visible = name === glass
  }
  function face(facing: number, separated = false) {
    exposed.value = separated
    frontCoverage.value = separated ? 1 : MathUtils.smoothstep(facing, -0.42, -0.12)
    rearCoverage.value = separated ? 1 : MathUtils.smoothstep(-facing, -0.14, -0.02)
    rear.visible = rearCoverage.value > 0
    for (const { part } of Object.values(lenses)) part.layers.set(frontCoverage.value > 0 ? 0 : 2)
  }
  fit('dome')
  face(1)
  return { fit, face }
}
