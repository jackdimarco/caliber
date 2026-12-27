export const dialFinish = `
uniform float style;
uniform float opening;
uniform float trackFinish;

#ifdef ENAMEL
vec3 enamel(vec3 V,vec2 radial,float radius,float boundary,float field){
  vec3 X=normalize(right),Y=normalize(up);
  vec3 axis=normalize(cross(X,Y));
  vec2 roll=pow(abs(p.xy)/vec2(16.96,16.96+form.y),vec2(form.x-1.))*sign(p.xy);
  float rim=smoothstep(14.47,16.81,boundary);
  vec2 shortWave=vec2(noiseAt(p.xy*.0031),noiseAt(p.xy*.0028+.41));
  vec2 polish=vec2(noiseAt(p.xy*.024),noiseAt(p.xy*.026-.3));
  vec2 broad=vec2(sin(p.x*.34+p.y*.21),sin(p.y*.41-p.x*.12));
  vec2 slope=.009*shortWave+.0021*polish+.004*broad+.063*rim*roll;
  slope+=radial*(.022*radius/16.96-.103*exp(-max(.0,radius-.79)*3.7));
  vec3 N=normalize(axis+X*slope.x+Y*slope.y);
  vec3 R=reflect(-V,N);
  vec3 front=normalize(R+(X*p.x+Y*p.y)*.016);
  vec3 roomDir=roomRay(front);
  float angle=clamp(dot(N,V),0.,1.);
  float fresnel=.039+.79*pow(1.-angle,5.);
  float across=dot(roomDir.xy,vec2(.857,-.515));
  float strip=band(across,-.692,.135,.052);
  float cut=band(across,-.559,.014,.019);
  float diff=band(across,-.209,.169,.169);
  float key=softbox(front,.057);
  float reflection=studio(front,.128);
  float soft=smoothstep(.11,.79,roomDir.z);
  float light=.096*reflection+.237*key+soft*(.242*strip+.157*cut+.163*diff);
  float bright=smoothstep(.23,.81,tint.r);
  float cloud=noiseAt(p.xy*.0013)+.46*noiseAt(p.xy*.0053);
  float grain=.026*noiseAt(p.xy*.095)+.022*polish.y+.023*cloud;
  float wash=smoothstep(-14.,13.,dot((p.x*right+p.y*up),keyRay(normalize(vec3(-.51,.86,0.)))));
  vec3 body=tint*(.736+.226*field+.026*angle+grain-.074*rim);
  body*=mix(vec3(.859,.898,.959),vec3(1.026,1.016,.994),wash);
  body+=vec3(.004,.003,.001)*cloud;
  vec3 reflected=reflectedMetal(vec3(.0),vec3(1.),R,N,.28);
  vec3 white=mix(vec3(.907,.969,1.),vec3(1.,.983,.926),bright);
  vec3 glaze=white*light+reflected*.439;
  float reading=mix(1.,3.8,bright);
  vec3 result=sqrt(max(vec3(0.),body*body*(1.-fresnel)+fresnel*reading*glaze));
  result+=white*(.055*key+.021*strip)*bright;
  return mix(tint*.44,result,smoothstep(.42,.96,abs(dot(normalize(n),axis))));
}
#endif
void main(){
  float r = length(p.xy);
  float angle = atan(p.y,p.x);
  vec3 V = normalize(eye);
  vec3 L = keyRay(normalize(vec3(-.52,.73,.61)));
  vec3 H = normalize(V+L);
  vec2 h = vec2(dot(H,right),dot(H,up));
  float a = angle-atan(h.y,h.x);
  float hair = noiseAt(vec2(sin(angle)*2.4,cos(angle)*2.4));
  float dust = noiseAt(p.xy*.1);
  float lobe = pow(abs(cos(a)), 5.);
  float incidence=dot(normalize(n),H);
  float highlight=pow(abs(cos(a)),38.);
  float intensity=.474+.13*cos(2.*a)+.495*lobe+.169*highlight;
  vec2 radial=vec2(cos(angle),sin(angle));
  float thread=noiseAt(radial*6.48+p.xy*.0017);
  float silk=noiseAt(radial*.854+p.xy*.002);
  float metalGrain=(hair*.143+thread*.112+silk*.051+dust*.036)*(.42+.58*lobe);
  float sheen=pow(clamp(incidence,0.,1.),40.);
  vec3 color=tint*intensity+metalGrain+.063*pow(lobe,3.)+.087*highlight*sheen;
  float groove = cos(r*47.)*(1.-smoothstep(.038,.11,fwidth(r)));
  vec3 normal=normalize(n);
  float field = .52 + .48*dot(normal,L);
  float boundary=dialRadius(p.xy)/opening;
  float falloff = 1.-.21*smoothstep(14.8,16.75,boundary);
#ifdef SUNBURST
  if(style == 0. || style == 6.){
    vec2 silkNormal = radial*(.18*r/16.96+.014*silk);
    float brushedRay=dot(h-silkNormal,vec2(-radial.y,radial.x));
    float sweep=exp(-sq(brushedRay*6.8))*smoothstep(.38,3.8,r);
    float glint=exp(-sq(brushedRay*20.))*(.76+.24*thread);
    float footprint=length(fwidth(radial));
    float resolve=(1.-smoothstep(.001,.006,footprint))*smoothstep(1.,5.,r);
    float striae=noiseAt(radial*1.37+.0034*p.xy);
    float grain=resolve*(striae*.127+thread*.082)*(.49+.87*sweep);
    float spun=noiseAt(radial*.382+p.xy*.00128);
    float brush=exp(-sq(brushedRay*3.61))*(.21+.79*smoothstep(.46,8.7,r));
    grain+=(.017+.052*brush)*spun+.027*dust;
    color=tint*(.59+.155*cos(2.*a)+.352*lobe+.136*sweep+.079*highlight)
      +metalGrain*(.88+.42*sweep)+.043*sweep+.072*glint+.041*sheen+grain;
  }
  if(style == 6.) {
    color *= 1.-.69*smoothstep(5.8,16.3,boundary);
    color += .051*sq(1.-smoothstep(0.,15.,r));
  }
#elif defined(ENGRAVED)
  if(style == 1.){
    float warp=24.*angle+r*.7;
    float wave=31.2*r+3.55*sin(warp);
    float crossCut=38.*angle-r*3.;
    float cuts=sin(wave)*cos(crossCut);
    float angular=length(fwidth(radial));
    float width=max(fwidth(wave),38.*angular+3.*fwidth(r));
    float aa=(1.-smoothstep(.81,3.87,width))*smoothstep(.75,2.4,r);
    float pitch=cos(wave)*cos(crossCut);
    float tilt=-sin(wave)*sin(crossCut);
    vec2 slope=radial*(pitch-.095*tilt)+vec2(-radial.y,radial.x)*(1.21*tilt+2.72*cos(warp)*pitch)/max(r,.83);
    float shine=pow(max(0.,dot(normalize(vec3(.41*slope,1.)),vec3(h,incidence))),18.);
    float engraved=(.091*cuts+.157*dot(slope,h)+.208*(shine-.338))*aa;
    float track=smoothstep(11.418,11.49,r);
    float lip=.099*band(r,11.52,.035,.028)-.182*band(r,11.389,.042,.027);
    float plate=mix(.721+.151*lobe+1.23*engraved,.812+.152*sq(sin(a))+.042*groove,track);
    color=tint*(plate+lip+dust*.062)+.063*shine*aa*(1.-track);
  }
  if(style == 2.) {
    float brushed=noiseAt(p.xy*vec2(.172,.0035))+.38*noiseAt(p.xy*vec2(.055,.0037));
    float beam=pow(abs(dot(h,vec2(.996,.089))),2.);
    float silk=exp(-sq((h.y-.021*p.y)*4.2));
    color=tint*(.658+.171*lobe+dust*.094+.127*brushed+.065*beam+.193*silk)+.052*highlight;
  }
  if(style == 5.){
    float y = p.y*1.17;
    float cut = fract(y);
    float relief = (.084*band(cut,.23,.065,.045)-.218*band(cut,.12,.06,.052)-.058*cut);
    float streak = noiseAt(vec2(p.x*.006,p.y*.23));
    color = tint*(.83+.195*lobe+relief+streak*.175+dust*.045);
  }
  if(style==7.) {
    vec2 uv=p.xy*mat2(.85,.52,-.52,.85);
    float drift=noiseAt(uv*.0017);
    uv.y+=drift*.62+.095*sin(uv.x*1.3+uv.y*1.23);
    float bark=noiseAt(uv*vec2(.004,.024))+.6*noiseAt(uv*vec2(.013,.061))+.21*dust;
    float ridge=1.-abs(bark);
    float sparkle=clamp((dFdy(ridge)-dFdx(ridge))*2.,-.65,.9);
    color=tint*(.714+.068*lobe+.094*ridge+sparkle*.103+.091*drift+dust*.047);
    color+=vec3(.061,.074,.089)*pow(max(0.,ridge),9.);
  }
  if(style==8.){
    float phase=angle*96.;
    float ridge=asin(sin(phase))*.63662;
    float mask=1.-smoothstep(.7,3.4,96.*length(fwidth(radial)));
    float shine=pow(abs(cos(a+.26*ridge)),8.);
    float flake=(.227*ridge+.16*pow(abs(ridge),9.)+.7*(shine-lobe))*mask;
    float mid=smoothstep(.39,.63,tint.r);
    float shade=.52+.166*cos(2.*a)+.435*lobe+flake*.65;
    color=tint*mix(shade,.36+.6*shade,mid)+.143*shine*mask+hair*.18+(.023+dust*.084);
    color*=1.-.22*smoothstep(9.,16.6,boundary);
  }
  if(style==18.){
    float d=boundary-11.14;
    vec2 uv=p.xy*vec2(7.8,8.6);
    float a=uv.x+.9*sin(uv.y);
    float b=uv.y+.9*sin(uv.x);
    float resolve=1.-smoothstep(.6,3.,max(fwidth(a),fwidth(b)));
    vec2 relief=vec2(cos(a),cos(b));
    float spec=pow(max(0.,dot(normalize(vec3(.38*relief,1.)),vec3(h,incidence))),13.);
    float cut=.072*dot(relief,h)+.069*sin(a)*sin(b)+.155*spec;
    float center=.724+.149*field+.077*sheen+cut*resolve;
    float chapter=.829+.142*field+.026*groove;
    color=tint*(mix(center,chapter,smoothstep(-.05,.05,d))+.051*dust);
    color+=.098*band(d,-.095,.043,.048)-.29*band(d,0.,.06,.044)-.159*band(d,.29,.038,.041);
  }
  if(style==10.){
    float woven=noiseAt(p.xy*vec2(.12,.003))+noiseAt(p.xy*vec2(.002,.096));
    vec2 threads=sin(30.*p.xy)*(1.-smoothstep(vec2(.035),vec2(.096),fwidth(p.xy)));
    color=tint*(.737+.198*lobe+.27*woven+.121*dust+.061*dot(threads,h));
  }
  if(style==11.){
    float tooth=noiseAt(p.xy*.047)+.58*noiseAt(p.xy*.166);
    float glint=pow(max(.0,tooth+.27),4.);
    float granules=pow(max(0.,dust+.38),3.)*(.6+.4*field);
    color=tint*(.663+.258*field+.143*tooth+.098*dot(radial,h)*smoothstep(4.,14.,r))+.014+.059*dust+.032*glint+.031*granules;
  }
  if(style==12.){
    vec2 tile=p.xy*vec2(1.06,1.12);
    vec2 local=fract(tile+.5)-.5;
    float wall=max(abs(local.x),abs(local.y));
    float aa=clamp(.6*max(fwidth(tile.x),fwidth(tile.y)),.012,.22);
    float seam=smoothstep(.444-aa,.46+aa,wall);
    float shoulder=smoothstep(.282-aa,.296+aa,wall)-seam;
    vec2 slope=mix(vec2(0.,sign(local.y)),vec2(sign(local.x),0.),smoothstep(-aa,aa,abs(local.x)-abs(local.y)));
    float relief=dot(slope,h);
    float sheen=pow(max(0.,1.-length(slope*.42-h)),6.);
    color=tint*(.77+.15*lobe+.085*dust+.06*hair+shoulder*(.12+relief*.86)-.39*seam);
    color+=.39*sheen*shoulder+.046*sq(lobe)+.033*shoulder*relief;
    color=mix(color,tint*(.66+.31*lobe+.051*groove+.043*dust),smoothstep(14.98,15.1,boundary));
  }
  if(style==13.){
    float stepOut=smoothstep(11.58,11.67,r);
    float chapter=mix(.93+.047*field+.072*dust,.69+.17*lobe+.044*groove+.048*dust,stepOut);
    float lip=.123*band(r,11.55,.042,.042)-.197*band(r,11.69,.041,.042);
    color=tint*(chapter+lip)+.014*field;
  }
#elif defined(INLAID)
  if(style==14.){
    vec2 uv=p.xy*vec2(.369,.55);
    uv.x*=1.+.00093*sq(p.y);
    uv.y+=.008*sq(p.x);
    vec2 local=fract(uv+.5)-.5;
    float aa=clamp(.48*max(fwidth(uv.x),fwidth(uv.y)),.004,.13);
    vec2 corner=abs(local)-vec2(.37,.33);
    float dist=length(max(corner,0.))+min(max(corner.x,corner.y),0.);
    float seam=smoothstep(.085-aa,.093+aa,dist);
    float lip=smoothstep(.011-aa,.055+aa,dist)-seam;
    vec2 slope=normalize(sign(local)*max(vec2(.0001),corner));
    float gloss=pow(clamp(1.-length(h-.36*slope),0.,1.),5.);
    float flank=dot(slope,h);
    float ridge=band(dist,.041,.009,.014+aa);
    float roll=dot(local,h);
    color=tint*(.81+.25*lobe-.52*seam+.084*dust+.046*hair+lip*(.035+.88*flank)+.19*roll);
    color+=.018+.061*sheen+.392*gloss*lip+.036*highlight+.081*ridge*(.49+flank);
    color*=1.-.413*smoothstep(5.71,16.67,boundary);
  }
  if(style==15.){
    float ripple=noiseAt(p.xy*vec2(.008,.0014));
    vec2 cut=vec2(p.x+.43*ripple+.16*sin(p.y*.62+p.x*.31),p.y);
    float ridges=noiseAt(cut*vec2(.036,.0023))+.57*noiseAt(cut*vec2(.101,.0047));
    float micro=noiseAt(cut*vec2(.226,.009));
    float feather=1.-smoothstep(.053,.172,fwidth(cut.x));
    float plane=clamp(ridges+.34*micro*feather,-1.,1.);
    float glint=pow(max(0.,1.-abs(h.x-.36*plane)),7.);
    color=tint*(.78+.097*ripple+.14*field+.094*dust+.258*plane*h.x)+(.081+.186*feather)*glint+.061*plane;
  }
  if(style==16.){
    float ridge=band(boundary,11.26,.054,.058);
    float cut=band(boundary,11.41,.043,.052);
    float outer=smoothstep(11.38,11.48,boundary);
    color=tint*(.76+.194*field+.086*dust+.13*sheen+.126*ridge-.269*cut+outer*(.16*lobe+.049*groove-.144));
  }
  if(style==17.){
    float centerMask=smoothstep(.91,3.26,r);
    float petal=12.*angle+.26*r;
    float wave=.35*cos(petal)*centerMask;
    float path=2.93*(r+wave);
    float cell=fract(path)-.5;
    float sweep=sin(6.283185*cell);
    float resolve=1.-smoothstep(.14,.59,fwidth(path));
    vec2 tangent=vec2(-radial.y,radial.x);
    vec2 slope=radial-tangent*(4.2*sin(petal)*centerMask/max(.91,r));
    float cut=dot(h,normalize(slope));
    float flank=pow(max(0.,1.-abs(.55*sweep-cut)),6.);
    float reflection=(.21*flank+.092*sweep*cut-.064*band(cell,0.,.03,.075))*resolve;
    float edge=smoothstep(11.33,11.52,boundary);
    float channel=band(boundary,11.41,.047,.059);
    float broad=pow(abs(cut),4.);
    vec3 turning=tint*(.684+.149*field+.34*sq(cut)+.048*dust)+reflection+.061*broad;
    vec3 outside=tint*(.79+.12*field+.08*groove+.04*dust);
    color=mix(turning,outside,edge)*(.99-.38*channel)+.1*band(boundary,11.54,.04,.048);
    color+=.064*sheen+.058*highlight;
  }
  if(style==19.){
    vec2 cut=mat2(.89,-.456,.456,.89)*p.xy;
    float tide=noiseAt(cut*vec2(.0011,.0019))+.48*noiseAt(cut*.0042);
    float layer=cut.y*.98+1.71*tide+.41*sin(.85*cut.x+cut.y*.18)+.19*noiseAt(cut*.013);
    float view=dot(normalize(n),V)+dot(h,vec2(.46,-.9));
    vec3 film=cos(2.23*layer+6.1*view+vec3(0.,2.1,4.2));
    vec3 over=cos(.72*layer-7.*view+5.*tide+vec3(2.,0.,4.));
    vec3 shell=film*.045+over*.081;
    float sheet=.49+.51*smoothstep(-.16,.35,tide+sin(layer)*.13);
    color=tint*(.84+.11*field+.114*tide+.04*dust+.034*sin(layer*5.9));
    color+=(.69+.31*sheen)*shell*sheet+vec3(.085,.092,.1)*pow(.5+.5*sin(layer+4.*view),8.);
  }
  if(style==20.){
    vec2 cut=mat2(.91,.414,-.414,.91)*p.xy;
    float drift=noiseAt(cut*.0011)+.27*noiseAt(cut*.0041)+.094*noiseAt(cut*.013);
    float vein=length((cut-vec2(24.,-4.))*vec2(1.,.75))+drift*1.11+.39*sin(cut.y*.34);
    float knot=sin(vein*1.76)+.32*sin(vein*4.32)+.184*sin(vein*13.36)+.089*sin(vein*28.);
    float white=smoothstep(.54,1.21,knot);
    color=mix(tint*vec3(.48,.51,.54),tint*1.26+vec3(.09,.012,.053),.51+.35*knot)+white*vec3(.075,.093,.047);
    color*=.861+.21*field+.077*dust+.208*drift;
  }
  if(style==21.||style==22.){
    float stone=noiseAt(p.xy*.0026)+.57*noiseAt(p.xy*.0091)+.29*noiseAt(p.xy*.031);
    float flake=noiseAt(p.xy*.112)+.63*noiseAt(p.xy*.061);
    float shine=pow(.5+.5*cos(24.*stone+7.*dot(h,vec2(.69,-.46))),5.);
    float rock=style==21.?1.:0.;
    vec2 grid=p.xy*2.34;
    vec2 cell=floor(grid);
    vec3 seed=fract(vec3(cell.xyx)*vec3(.123,.147,.119));
    seed+=dot(seed,seed.yxz+33.33);
    vec3 pick=fract((seed.xxy+seed.yzz)*seed.zyx);
    float radius=.059+.123*pick.y;
    float aa=min(.37,.48*length(fwidth(grid)));
    float grain=1.-smoothstep(radius-aa,radius+aa,length(fract(grid)-.5-.48*(pick.xy-.5)));
    float spark=grain*step(.79+.137*rock,pick.z)+smoothstep(.331+.063*rock,.56,flake+.061*stone);
    color=tint*(.75+.34*field+.16*dust+.68*stone*rock)+rock*vec3(.091,.112,.13)*smoothstep(.24,.49,stone);
    color+=spark*(.41+1.4*shine)*mix(vec3(.69,.84,1.),vec3(1.,.77,.43),rock);
  }
  if(style==23.){
    float flute=r*(10.9+1.29*cos(12.*angle+.28*r));
    float aa=1.-smoothstep(1.7,4.3,fwidth(flute));
    float petal=sin(12.*angle+.28*r);
    float glint=pow(.5+.5*cos(flute+petal+3.*a),6.);
    color=tint*(.716+.146*field+.092*cos(a*2.)+.094*petal*sin(a)+.03*dust);
    color+=aa*(.073*sin(flute)+.19*glint)+.088*sheen;
  }
#elif defined(ENAMEL)
  color=enamel(V,radial,r,boundary,field);
  if(style==9.){
    float phase=.912*p.x+.03*p.y;
    float path=p.y-.455*sin(phase)-.032*sin(2.*phase);
    float s=fract(path/1.572+.5)-.5;
    float aa=clamp(.46*fwidth(path)/1.572,.006,.21);
    float groove=1.-smoothstep(.085-aa,.102+aa,abs(s));
    float lip=1.-smoothstep(.02,.046+aa,abs(abs(s)-.096));
    vec2 slope=normalize(vec2(-.362*cos(phase)-.084*cos(2.*phase),1.));
    float bevel=dot(h,slope)*sign(s);
    float flash=pow(max(0.,1.-abs(.46-bevel)),6.);
    float coverage=1.-smoothstep(14.88,15.09,boundary);
    vec3 ceramic=tint*(.79+.162*field+.056*dust+.135*sheen);
    color=mix(ceramic,color,.57);
    float gleam=pow(max(0.,1.-abs(.27*slope.x+h.x)),3.);
    color+=coverage*(lip*(.183*flash+.057+.167*bevel+.164*gleam*step(0.,s))-groove*color*.419);
    color*=.917+.146*sin(phase*.22+.69)+.107*sq(sin(p.y*.146));
    color*=1.-.45*band(boundary,15.01,.046,.043);
    color+=.075*band(boundary,15.105,.034,.046);
  }
#endif
  if(style == 4.){
    float cuts = cos(r*58.)*(1.-smoothstep(.038,.096,fwidth(r)));
    float light = smoothstep(.344,.56,dot(tint,vec3(.26,.57,.17)));
    float snailing=cos(111.*r+.45*sin(angle))*(1.-smoothstep(.016,.052,fwidth(r)));
    color = tint*(.49+.26*light + (.46-.24*light)*sq(sin(a))) + .038*cuts + .038*dust;
    color+=.054*snailing*(.4+.6*lobe)+.071*pow(abs(sin(a)),15.);
    float registerEdge=smoothstep(2.84,2.98,r);
    color=mix(color,tint*(.56+.18*light+.236*lobe+.034*cuts+.056*dust),.74*registerEdge);
    color*=1.-.31*band(r,2.88,.036,.049);
    color+=.099*band(r,2.946,.031,.046)*(.4+.6*lobe);
    color *= 1.-.38*smoothstep(4.08,4.47,r);
  } else {
    float station=16.96+(boundary-16.96)*r/max(.001,boundary*opening);
    float aa=clamp(fwidth(station)*.55,.021,.21);
    if(trackFinish>0. && style!=9. && style!=12. && style!=14.){
      float rail=step(1.5,trackFinish);
      float line=mix(15.136,15.025,rail);
      float turn=cos(46.*station)*(1.-smoothstep(.035,.117,fwidth(station)));
      float shoulder=smoothstep(line-aa,line+aa,station);
      float grade=dot(radial,h);
      vec3 shelf=tint*(.693+.187*sq(sin(a))+.049*turn+.074*dust+.063*grade);
      float strength=style==3.||style==11.?.226:.59;
      color=mix(color,shelf,shoulder*(strength+.09*rail));
      color*=1.-(.194+.086*rail)*band(station,line-.026,.029,aa);
      color+=vec3(.083+.066*grade)*band(station,line+.052,.029,aa);
    }
    vec3 lacquer=normalize(reflect(-V,normal)+(p.x*right+p.y*up)*.018);
    float cover=style==3.||style==11.?0.:style==7.||style==10.?.42:1.;
    float glancing=pow(clamp(1.-dot(V,normal),0.,1.),3.);
    float gloss=softbox(lacquer,.086);
    float gleam=band(dot(roomRay(lacquer).xy,vec2(-.563,.827)),.72,.13,.154);
    color+=vec3(.94,.975,1.)*cover*((.063+.1*glancing)*gloss+.019*gleam);
    float shade=smoothstep(15.61,16.64,station);
    float edgeShade=smoothstep(12.7,16.82,station);
    float bounced=pow(max(0.,dot(radial,normalize(h+vec2(.00001)))),5.);
    color *= falloff*(1.-(.233+.124*dot(radial,h))*shade);
    color*=1.-edgeShade*(.087+.139*bounced);
    color+=vec3(.92,.966,1.)*.046*band(station,16.44,.076,.204)*(.34+.66*bounced);
  }
  vec2 axis=samplingAxis();
  float ambient=0.;
  float contact=0.;
  float pitch=clamp(length(right),.5,1.12);
  for(int i=0;i<12;i++){
    float t=(float(i)+.5)/12.;
    float extent=(.031+.64*t*t)*pitch;
    float dz=(point.z-textureLod(depthMap,point.xy+axis*extent/depthSpan,0.).r)*140.;
    float raised=smoothstep(.014,.036+extent*.79,dz);
    float close=1.-smoothstep(.31,1.09,dz);
    contact+=raised*close*(1.22-.57*t);
    ambient+=raised*(1.-close)*(1.-smoothstep(1.18,2.11,dz));
    axis=mat2(-.7374,.6755,-.6755,-.7374)*axis;
  }
  float penumbra=mix(1.49,.67,smoothstep(.2,4.6,contact))*pitch;
  float direct=visibility(style==4.?.59:penumbra,32);
  float shade=exp(-(.046*contact+.014*ambient)*keyStrength);
  gl_FragColor=vec4(color*shade*direct,1.);
}`

export function dialFamily(style: number) {
  if (style === 3 || style === 9) return 'ENAMEL'
  if (style === 0 || style === 4 || style === 6) return 'SUNBURST'
  return style < 14 || style === 18 ? 'ENGRAVED' : 'INLAID'
}

export const finishes = {
  motherPearl: { rgb: [0.976, 0.956, 0.943], style: 19 },
  pearlCloud: { rgb: [0.245, 0.286, 0.338], style: 19 },
  malachite: { rgb: [0.063, 0.432, 0.298], style: 20 },
  ultramarine: { rgb: [0.065, 0.185, 0.464], style: 21 },
  aventurine: { rgb: [0.049, 0.084, 0.187], style: 22 },
  petals: { rgb: [0.979, 0.876, 0.761], style: 23 },
  pinkSun: { rgb: [1.035, 0.772, 0.722], style: 2 },
  lilac: { rgb: [0.834, 0.741, 0.936], style: 0 },
  milk: { rgb: [1.034, 1.02, 1.003], style: 3 },
  garnet: { rgb: [0.469, 0.048, 0.108], style: 3 },
  enamelBlue: { rgb: [0.057, 0.197, 0.397], style: 17 },
  verdant: { rgb: [0.049, 0.289, 0.243], style: 17 },
  nacre: { rgb: [0.889, 0.856, 0.78], style: 17 },
  smoke: { rgb: [0.275, 0.272, 0.287], style: 17 },
  pacific: { rgb: [0.054, 0.223, 0.344], style: 14 },
  anthracite: { rgb: [0.188, 0.196, 0.209], style: 14 },
  indigo: { rgb: [0.092, 0.182, 0.284], style: 12 },
  lapis: { rgb: [0.052, 0.242, 0.539], style: 0 },
  guilloche: { rgb: [0.978, 0.966, 0.919], style: 18 },
  mangrove: { rgb: [0.062, 0.281, 0.202], style: 14 },
  birch: { rgb: [0.934, 0.942, 0.923], style: 15 },
  shale: { rgb: [0.109, 0.216, 0.307], style: 15 },
  opal: { rgb: [1.008, 0.973, 0.895], style: 16 },
  mulberry: { rgb: [0.35, 0.11, 0.212], style: 0 },
  midnight: { rgb: [0.108, 0.188, 0.279], style: 0 },
  argent: { rgb: [0.92, 0.914, 0.89], style: 1 },
  forest: { rgb: [0.09, 0.33, 0.265], style: 0 },
  champagne: { rgb: [1, 0.835, 0.615], style: 2 },
  wine: { rgb: [0.512, 0.103, 0.163], style: 6 },
  ivory: { rgb: [0.985, 0.945, 0.844], style: 3 },
  salmon: { rgb: [1.045, 0.711, 0.547], style: 1 },
  glacier: { rgb: [0.647, 0.826, 0.9], style: 5 },
  lagoon: { rgb: [0.061, 0.436, 0.492], style: 6 },
  drift: { rgb: [1.013, 1.038, 1.07], style: 7 },
  blueIce: { rgb: [0.68, 0.886, 1.009], style: 7 },
  dusk: { rgb: [0.335, 0.128, 0.297], style: 8 },
  azure: { rgb: [0.094, 0.335, 0.602], style: 8 },
  mint: { rgb: [0.739, 0.862, 0.651], style: 8 },
  ripple: { rgb: [0.026, 0.203, 0.409], style: 9 },
  sand: { rgb: [0.977, 0.945, 0.863], style: 10 },
  slate: { rgb: [0.287, 0.325, 0.37], style: 10 },
  army: { rgb: [0.192, 0.221, 0.151], style: 11 },
  abyss: { rgb: [0.051, 0.059, 0.063], style: 11 },
  fjord: { rgb: [0.084, 0.263, 0.462], style: 12 },
  celadon: { rgb: [0.598, 0.877, 0.804], style: 12 },
  basalt: { rgb: [0.224, 0.247, 0.279], style: 12 },
  porcelain: { rgb: [0.969, 0.948, 0.912], style: 12 },
  pewter: { rgb: [0.927, 0.92, 0.897], style: 13 },
  coffee: { rgb: [0.377, 0.243, 0.182], style: 13 },
  denim: { rgb: [0.121, 0.211, 0.312], style: 13 },
  ochre: { rgb: [0.894, 0.759, 0.538], style: 11 },
  ember: { rgb: [0.756, 0.315, 0.154], style: 6 },
  blossom: { rgb: [1.05, 0.791, 0.806], style: 7 },
  onyx: { rgb: [0.038, 0.043, 0.055], style: 3 },
}
