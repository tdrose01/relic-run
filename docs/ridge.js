'use strict'
// Glides use the same trail coordinate, coins, and checkpoints
// as the running sections. Distance along the curve drives the lift and flare.
const sunspire=(()=>{
 const spans=gaps.filter(g=>g[2]==='glide').map(([lip,end],index)=>({
  from:lip-.34,to:end+1.34,lip,end,index,
  coins:tokens.filter(o=>o.s>lip&&o.s<end)
 }))
 // Early trials allow one miss. Ice and eclipse flights demand every
 // ring. Rings banked before a fall count toward the next attempt.
 const quota=p=>expert?p.coins.length-(rank<6?1:0):0
 const phaseAt=(span,z)=>clip01((z-span.from)/(span.to-span.from))
 function envelope(span,z){
  const u=phaseAt(span,z)*PI
  return sin(u)*(4.33+1.13*cos(u))+.15*sin(u*4)*sin(u)
 }
 const gates=[]
 let tipUntil=-1
 // Reuse the ambient noise bus for the rush of wind. Pause and mute
 // continue to be controlled by the game's audio master.
 function breeze(loud){
  if(soundscape&&!muted)soundscape.wash.gain.setTargetAtTime(loud?.174:.056,audio.currentTime,.24)
 }
 for(const span of spans)for(let i=0;i<span.coins.length;i++){
  const token=span.coins[i]
  token.height=envelope(span,token.s)+1.14
  token.g.position.y=token.height
  const ring=makeRing(token,i)
  gates.push(ring)
 }
 function reset(){
  tipUntil=-1;breeze(false)
  for(const g of gates)g.flash=-1
  $('air').hidden=true
 }
 function launch(prevS){
  if(speed<=0)return
  const span=spans.find(p=>s>=p.from&&prevS<p.from)
  if(!span)return
  glide={span,age:0,u:0,open:0,bank:0,y:h,v:on?4.85:clamp(lift,-1,5.45),x:a-trail(s)}
  on=false;roll=jumpEdge=jumpTime=boost=grace=0;rollPending=false
  speed=max(5.82,speed);lat*=.45
  yaw=pitch=inspect=0;drag=pinch=null
  tone(242,.38,622);breeze(true)
 }
 function fly(dt,l){
  const g=glide,p=g.span
  speed=lag(speed,7.65,5,dt);s=min(p.to,s+speed*dt)
  g.age+=dt;g.u=phaseAt(p,s)
  const reach=s-p.from,remaining=p.to-s
  g.open=timed(reach,0,2.8)*timed(remaining,.06,3.1)
  lat=lag(lat,clamp(l,-1,1)*5.36,abs(l)<.095?18:11.8,dt)
  g.x=clamp(g.x+lat*dt,-2.8,2.8)
  const flare=timed(remaining,5.18,1.08)
  g.x*=Math.exp(-dt*flare*6.1)
  a=trail(s)+g.x
  const old=h
  h=mix(max(0,g.y+g.v*g.age-3.6*g.age*g.age),envelope(p,s),timed(reach,.05,3.94))
  lift=(h-old)/dt
  const tangent=(trail(s+.16)-trail(s-.16))/.32
  heading=Math.atan(tangent+lat*.048*(1-flare))
  g.bank=lag(g.bank,(lat*.073+.025*sin(t*2.7))*(1-flare),6.25,dt)
  if(s>=p.to){
   const n=p.coins.filter(o=>o.got).length
   breeze(false);on=true;h=altitude(s);glide=null;lift=lat=0;grace=.115;speed=6.55
   if(n<quota(p)){
    hurt('Rings '+n+' / '+quota(p)+'  ·  Retry flight')
    return
   }
   toast(n===p.coins.length?'Perfect flight  ·  All '+p.coins.length+' rings':'Rings  ·  '+n+' / '+p.coins.length,1.4)
   if(n===p.coins.length){chime(784,784,.38,.055);chime(1175,1175,.45,.05,.12)}
  }
 }
 function cue(message,gap){
  const close=gap&&gap[0]-s<=min(2.05,5.04-(gap[1]-gap[0]))
  const signal=!!(gap&&!glide&&!held&&!climb&&!freeze&&!jumpEdge&&jumpTime<=0&&(on&&close||gap===nextRollExit()))
  for(const id of ['jump','jumpKey'])$(id).classList.toggle('ready',signal)
  $('air').hidden=!glide
  $('heading').hidden=!!glide
  if(glide){
   const p=glide.span
   const count=p.coins.filter(x=>x.got).length
   textAt('courseName',expert?(count>=quota(p)?'Landing safe':'Target '+quota(p)) :coral?'Reef flight':p.index?'Summit flight':'Cloud flight')
   $('ringTally').classList.toggle('flash',t<tipUntil)
   textAt('ringTally',count+' / '+p.coins.length+' rings')
   const next=p.coins.find(o=>!o.got&&o.s>s+.02)
   if(!next&&count<quota(p))return 'Short of rings  ·  Retry at last flag'
   if(!next)return p.end-s<3?'Landing  ·  Keep running':'Glide to the far ledge'
   const delta=next.g.position.x-trail(next.s)-glide.x
   if(abs(delta)<.78)return 'On course  ·  Fly straight'
   return touchControls.matches?(delta>0?'Steer right  →':'←  Steer left'):(delta>0?'Steer right  ·  D or →':'Steer left  ·  A or ←')
  }
  const ahead=spans.find(p=>p.lip>=s&&p.lip-s<=8.6)
  if(ahead&&!freeze)return expert?'Glide  ·  Catch '+quota(ahead)+' of '+ahead.coins.length+' rings':'Run off the wing marks to glide'
  if(message==='Jump across the water')return 'Jump across the gap'
  if(message==='Jump now!')return touchControls.matches?'Tap Jump now':'Jump now  ·  Space'
  return message
 }
 function collect(o){
  const g=gates.find(g=>g.token===o)
  if(!g)return
  g.flash=t;tipUntil=t+.32
  const hz=[523,659,784,988,1047][g.index];chime(hz,hz,.48,.053,.02)
 }
 // If a player has just landed with uncollected rings, offer that
 // flight again until they leave the landing's checkpoint.
 function missedFlight(){
  return spans.find(p=>!glide&&p.end<s&&s<=p.end+14&&p.coins.some(c=>!c.got))
 }
 function panel(mode){
  const retry=$('retryFlag')
  retry.hidden=mode!=='pause'||freeze>0||!started
  textAt('retryFlag',missedFlight()?'Retry flight · Keep coins':'Retry from flag')
  if(mode==='pause'&&!expert)textAt('detail',touchControls.matches?
   'The wings open at a wing mark. Move the stick left and right to collect the ring coins. Missing a ring is safe.':
   'Hold W to run. Press Space to jump and '+rollKey+' to roll. Wings open at a wing mark. Steer with A and D or the arrows to collect ring coins.')
 }
 $('retryFlag').onclick=()=>{
  if(state!=='pause'||freeze>0)return
  const replay=missedFlight()
  if(replay)checkpoint=flags.findLastIndex(f=>f<replay.lip)
  if(expert)record.retried=true
  neutral();reset();spawn();persist();primary();toast('Back at the flag  ·  Coins kept')
 }
 function pose(p){
  const r=glide,bank=r.bank,down=timed(r.u,.815,1),breath=.019*sin(r.age*3)
  const hips=.88+breath+.052*down
  p.set([bank*.12,hips,-.159,.46-.24*down,.05,.21*bank,
         .62-.39*down,.017,bank*.56,.12-.13*down,-bank*.49,bank*.31])
  for(const [d,k,i] of sides){
   const lead=d<0?1:0,trailFoot=sin(r.age*2.42+d)*.047
   p.set([d*(.117+.034*lead)+bank*.19,
    mix(.35+.084*lead+trailFoot,lead?.196:.122,down),
    mix(-.771-.062*lead-.048*d*bank,lead?-.281:.233,down),
    .061*d,.92-.86*down,.136*d,-1.42,d*.61,-2.32,.12*d,0,.86],i)
  }
 }
 const flyingRig=makeWings()
 // Place each palm on its own moving control bar. Include the bank,
 // wing flex, and distance from the wrist joint to the middle of the grip.
 function handle(d){
  const {root,wings}=flyingRig,w=wings[d<0?0:1]
  const angle=root.quaternion.clone().multiply(w.quaternion).multiply(quat(-2.01,.08*d,.31*d))
  const goal=vec(d*.45,-.328,.29).applyQuaternion(w.quaternion)
    .multiply(root.scale).applyQuaternion(root.quaternion).add(root.position)
    .sub(vec(0,-.068,0).applyQuaternion(angle))
  return {goal,pole:vec(.81*d,-.69,-.53),angle,weight:glide.open}
 }
 function deploy(){
  const {root,wings}=flyingRig
  root.visible=!!glide&&glide.open>.012
  if(!root.visible)return
  const {open,bank}=glide
  root.position.set(0,1.878,-.025).lerp(offset(bones.pack,0,.08,-.178),1-open)
  root.rotation.z=bank*.57
  root.scale.set(.15+.85*open,.18+.82*open,.24+.76*open)
  for(const [j,w] of wings.entries()){
   const side=j===0?-1:1
   w.rotation.y=side*(1-open)*1.22
   w.rotation.z=bank*.43+side*((1-open)*.57+.021*sin(t*4.8)+.024*abs(bank))
  }
 }
 function scenery(){
  drawRidge();flyingRig.trails(glide)
  for(const g of gates){
   const age=g.flash<0?100:t-g.flash,hit=age<.37
   g.group.visible=hit||!g.token.got&&g.token.s>s-.45&&g.token.s<s+34
   if(s>g.token.s+.5)g.token.g.visible=false
   if(!g.group.visible)continue
   g.group.scale.setScalar(hit?1+age*3.36:1)
   const opacity=hit?1-age/.37:timed(g.token.s-s,-.36,.61)
   for(const mat of g.paints)mat.opacity=opacity
   g.arc.rotation.z=t*.47+g.index
  }
 }
 return {reset,launch,fly,cue,panel,collect,pose,handle,deploy,scenery}
})()
// Two articulated cedar frames carry overlapping vanes. Each stave has a
// shaped leading edge, camber and a fine loose tip that flexes in the wind.
function makeWings(){
 const root=group(turn),wings=[]
 root.visible=false
 const bronze=0x864118,rim=0xf4ad37,ivory=0xffedac,deep=0x133842
 const textiles=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:14,specular:0x373729})
 textiles.onBeforeCompile=shader=>{
  shader.uniforms.airTime=clock
  shader.vertexShader='uniform float airTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed.y+=uv.y*(.026*sin(position.x*5.1+airTime*8.)+.011*sin(airTime*15.+position.x*15.));')
 }
 for(const d of [-1,1]){
  const wing=group(root);wings.push(wing)
  const verts=[],colors=[],indices=[],uv=[]
  function locus(u,v){
   const bow=sin(PI*u),reach=.35+.43*u+.36*bow
   return vec(d*(.075+u*2.405),.027+.412*u+.26*bow-(.15+.35*bow)*v+.092*sin(PI*v),
     .32-.12*u-.67*u*u-(.66+reach-.81*u*u*u)*v)
  }
  function vane(cell,width,layer){
   const count=layer?11:13
   const k0=cell/count,k1=(cell+1)/count
   const leading=layer?.014:.23,limit=layer?.57:.99+.13*sin(k0*2.6)
   const tint=(layer?[0x30bda4,0x128d89,0x52c2a2]:[0x096775,0x0a525f,0x145263])[cell%3]
   const stops=layer?[[0,rim],[.1,ivory],[.14,bronze],[.18,tint],[.54,tint],[.61,0x195364],[.66,0xffc55b],[.75,0xb85e19],[.88,0xe5ae49],[1,ivory]]:
    [[0,deep],[.25,tint],[.48,tint],[.52,0xffbd4b],[.55,0xffdf88],[.58,0x8d2413],[.7,0xda5d1e],[.73,rim],[.77,deep],[.89,0x124658],[.93,0xe08224],[1,0xffdc81]]
   for(const [f,paint] of stops){
    for(let j=0;j<=6;j++){
     const v=j/3-1,k=(k0+k1)*.5+v*width*(1-.83*f**6)/count
     const sweep=.049*f*f*(1-k*.44)
     const q=locus(min(1.025,k+sweep),mix(leading,limit,f))
     q.y+=.013*(1-abs(v))+.036*layer+.0023*cell
     q.z-=.032*layer+.054*sin(f*PI)*j/6
     const c=new T.Color(paint).multiplyScalar((j===0||j===6?.47:j===3?1.3:j<3?.87:1)*(.89+.09*sin(cell*4.6)))
     const n=verts.length/3
     verts.push(q.x,q.y,q.z);colors.push(c.r,c.g,c.b);uv.push(k,f*f*(1-layer*.7))
     if(f&&j){
      if(d===1)indices.push(n-8,n-1,n,n-8,n,n-7)
      else indices.push(n-8,n,n-1,n-8,n-7,n)
     }
    }
   }
  }
  for(let j=0;j<13;j++)vane(j,.59,0)
  for(let j=0;j<11;j++)vane(j,.565,1)
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',verts],['color',colors],['uv',uv]])geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
  geo.setIndex(indices);geo.computeVertexNormals()
  mesh(wing,geo,textiles)
  sculpt(wing,p=>{
   for(let k=0;k<16;k++){
    const l=locus(k/16,0),r=locus((k+1)/16,0)
    rod(p,k%3===0?bronze:rim,l.toArray(),r.toArray(),.05-.024*k/16)
   }
   for(const u of [.17,.47,.72]){
    const q=locus(u,.21)
    rod(p,bronze,[0,-.06,0],q.toArray(),.027)
    orb(p,ivory,q.x,q.y-.018,q.z,.035)
   }
   const end=locus(.39,.01)
   rod(p,bronze,[.45*d,-.328,.29],end.toArray(),.017)
   rod(p,deep,[.315*d,-.328,.29],[.57*d,-.328,.29],.031)
   for(let x of [.3,.56])orb(p,rim,x*d,-.328,.29,.042)
  })
 }
 sculpt(root,p=>{
  for(let d of [-1,1]){
   rod(p,deep,[.1*d,-.49,-.38],[.19*d,0,.03],.041)
   rod(p,bronze,[.19*d,0,.03],[.46*d,-.328,.29],.029)
   rod(p,bronze,[0,0,-.11],[d*.38,0,.24],.063)
  }
  mesh(p,disc3,bronze,0,.002,-.21,.213,.162,.213).rotation.x=PI/2
  mesh(p,new T.TorusGeometry(.175,.033,6,24),rim,0,.002,-.30)
  mesh(p,gem,0x32cda4,0,0,-.328,.12,.15,.072)
  for(let i=0;i<12;i++){
   const q=i*PI/6
   mesh(p,gem,ivory,.218*cos(q),.218*sin(q),-.30,.065,.023,.024).rotation.z=q
  }
 })
 // Leave two short condensation trails, anchored to the moving wingtips.
 const history=[]
 const ribbons=wings.map(()=>{
  const geo=new T.BufferGeometry(),buffer=new T.Float32BufferAttribute(new Float32Array(24*6),3),uv=[],index=[]
  for(let j=0;j<24;j++){
   uv.push(0,j/23,1,j/23)
   const k=2*j
   if(j)index.push(k-2,k-1,k,k,k-1,k+1)
  }
  geo.setAttribute('position',buffer);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index)
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.77,.91,1.,.54*(1.-v.y)*(1.-abs(2.*v.x-1.)));}'})
  const part=mesh(scene,geo,mat);part.frustumCulled=false;part.visible=false;part.castShadow=false
  return part
 })
 function trails(flight){
  const active=flight?.open>.92
  if(!active)history.length=0
  else if(!history.length||t-history[0].time>.008){
   const points=wings.map((w,i)=>w.localToWorld(vec((i===0?-1:1)*2.47,.388,-.53)))
   if(history.length&&points[0].distanceTo(history[0].points[0])>1.8)history.length=0
   history.unshift({points,time:t})
   while(history.length>24||t-history.at(-1).time>.43)history.pop()
  }
  ribbons.forEach((part,i)=>{
   part.visible=history.length>=2
   if(!part.visible)return
   const pos=part.geometry.attributes.position
   for(let j=0;j<24;j++){
    const u=j/23,k=u*(history.length-1),l=F(k)
    const a=history[l].points[i],b=history[min(l+1,history.length-1)].points[i]
    const pt=a.clone().lerp(b,k-l)
    const r=.024+u*.083
    pos.setXYZ(2*j,pt.x-r,pt.y-r*.3,pt.z);pos.setXYZ(2*j+1,pt.x+r,pt.y+r*.3,pt.z)
   }
   pos.needsUpdate=true
  })
 }
 return {root,wings,trails}
}
function makeRing(token,index){
 const hoop=group(scene,token.g.position.x,token.height,-token.s),arc=group(hoop)
 const material=color=>new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,side:T.DoubleSide})
 const white=material(0xfff4a3),gold=material(0xffa216),dark=material(0xb25312)
 mesh(hoop,new T.TorusGeometry(1.245,.087,7,54),dark)
 mesh(hoop,new T.TorusGeometry(1.248,.068,7,54),gold,0,0,.057)
 mesh(hoop,new T.TorusGeometry(1.223,.029,6,54),white,0,0,.12)
 for(let j=0;j<4;j++){
  const q=PI*j*.5
  mesh(arc,gem,white,1.35*cos(q),1.35*sin(q),.07,.196,.11,.04).rotation.z=q
 }
 hoop.traverse(m=>{m.castShadow=false})
 return {group:hoop,arc,token,index,paints:[white,gold,dark],flash:-1}
}
// Mountain supports below the causeway, distant needle peaks and temples.
// The skyline is a photographic plate, all nearby terrain is solid geometry.
const drawRidge=(()=>{
 river.visible=coral||eclipse
 if(outer)river.position.y=coral?-3.1:-5
 const shard=new T.MeshPhongMaterial({
  color:frost?0x9addff:0x442638,emissive:frost?0x0d3f67:0x240604,flatShading:true,shininess:82,specular:0xffeded
 })
 const spine=new T.CylinderGeometry(.12,.56,1,5,1)
 const carapace=new T.DodecahedronGeometry(1,1)
 function edgeDetail(p,type,x,y,z,width,height,lean,tint){
  if(!frost&&!eclipse)return foliage(p,type,x,y,z,width,height,lean,tint)
  const h=height*(frost?.79:.57)
  const rand=landscapeSeed(x+z)
  for(let i=-1;i<=1;i++){
   const length=h*(i?rand(.36,.86):1.2),w=width*(i?.126:.23)
   const spike=mesh(p,spine,shard,x+i*width*.127,y+length*.37,-z+rand(-.12,.12),w,length,w)
   spike.rotation.set(rand(-.31,.31),rand(0,PI),lean*.264-.31*i)
  }
  mesh(p,carapace,stoneMat,x,y-.086,-z,width*.36,h*.32,width*.24)
  if(!frost)mesh(p,gem,ink,x+width*.15,y+h*.121,-z+.1,width*.022,h*.29,width*.052).rotation.z=-.41
 }
 const cliffMat=surfaces.cliff
 // The water occludes the bottoms of the tropical and volcanic cliffs.
 // On the high routes their bases dissolve into the cloud layer instead.
 cliffMat.transparent=!coral&&!eclipse
 cliffMat.side=T.FrontSide
 cliffMat.normalScale.setScalar(.87)
 cliffMat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{mistClock:clock,ore:{value:stoneMat.map}})
  shader.vertexShader='varying vec3 crag,face;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    crag=(modelMatrix*vec4(position,1.)).xyz;
    face=normal;`)
  shader.fragmentShader='varying vec3 crag,face;uniform float mistClock;uniform sampler2D ore;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    float breeze=crag.x*.65+mistClock*.27;
    vec2 layer=vec2(crag.x+crag.z*.71,crag.y+.13*crag.x-.081*crag.z);
    float grain=texture2D(ore,layer*.32).r;
    float height=crag.y-.58*sin(breeze)-.45*sin(crag.z*.7)+2.*(grain-.155);
    float slope=clamp(normalize(face).y,0.,1.);
    diffuseColor.rgb*=mix(1.44,3.04,grain*1.62);
    ${frost?`
     vec3 frostLayer=vec3(.44,.66,.94)*(.68+grain);
     float snow=smoothstep(.11,.56,slope+.56*grain+height*.019);
     diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.56,.79,1.32),frostLayer,snow);`:coral?`
     float tide=smoothstep(-3.2,-2.37,crag.y+.61*grain);
     float sand=1.-smoothstep(-2.34,-1.86,crag.y+grain);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.81,.66,.386)*(.49+grain),sand*tide);
     diffuseColor.rgb*=.66+.49*tide;`:eclipse?`
     diffuseColor.rgb*=vec3(.83,.64,.75);`:`
     diffuseColor.rgb*=vec3(.87,.93,1.16);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.18,.047)*(.62+grain),smoothstep(.29,.67,slope));`}
   `)
   .replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    ${eclipse?`
     float rift=texture2D(ore,crag.xz*.093+crag.y*.009+vec2(.018*grain,0.)).r;
     float fire=1.-smoothstep(.057,.098,rift+.028*grain);
     float lava=(1.-smoothstep(-5.22,-3.47,crag.y+grain))*(.13+.6*grain);
     totalEmissiveRadiance+=vec3(1.42,.132,.008)*(lava+fire*(.68+.26*sin(crag.y*2.31+mistClock*1.73)));`:''}
   `)
   .replace('#include <fog_fragment>',`
    ${coral?'if(crag.y< -3.115)discard;':eclipse?'if(crag.y< -5.015)discard;':''}
    // Preserve local contrast on shadowed rock across a flight span.
    float bank=1.-smoothstep(-14.,-1.35,height);
    float far=fogDensity*vFogDepth;
    float veil=1.-exp(-.42*far*far);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,veil);
    ${coral||eclipse?'':`
     vec3 clouds=${frost?'vec3(.41,.71,1.)':'vec3(.91,.812,.709)'};
     gl_FragColor.rgb=mix(gl_FragColor.rgb,clouds,.44*bank);
     gl_FragColor.a=smoothstep(-15.,-4.,height);
     if(gl_FragColor.a<.017)discard;`}
   `)
 }
 const ochre=new T.MeshLambertMaterial({map:path,color:coral?0xe4c89a:frost?0x91b8ef:eclipse?0x684456:0xb79878})
 const jade=new T.MeshPhongMaterial({map:path,bumpMap:path,bumpScale:.057,color:frost?0x85dfff:eclipse?0xa54646:0x3ea48f,shininess:15})
 const gilt=new T.MeshPhongMaterial({map:path,color:0xffbf61,specular:0xffba4d,shininess:22,emissive:0x442303})
 const gold=new T.MeshBasicMaterial({color:frost?0xb1fcff:eclipse?0xff9444:0xffdf77})
 const ink=new T.MeshBasicMaterial({color:eclipse?0xff5626:0x87ffdf})
 const sunOrb=new T.MeshBasicMaterial({color:0xfff5b2})


 const sides=[-1,1]
 function crown(p,x,y,z,n,w){
  for(let i=0;i<n;i++){
   const scale=w*(1-i*.09)
   cube(p,i===n-1?ochre:stoneMat,x,y+.33*i,-z,scale,.42,scale*.75)
   cube(p,i===n-1?gilt:greenMat,x,y+.18+.33*i,-z,scale*1.03,.065,scale*.79)
  }
  const top=y+.33*n
  for(let j of sides){
   for(let k of sides)cube(p,ochre,x+w*.18*j,top+.57,-z+w*.12*k,.37,1.48,.41)
  }
  for(let j of sides){
   const a=x+w*.183*j
   for(let k of sides){
    cube(p,gilt,a,top+1.1,-z+w*.12*k,.51,.101,.54)
    mesh(p,rubble(j+k),stoneMat,a,top+.05,-z+w*.12*k,.62,.195,.61)
   }
  }
  cube(p,jade,x,top+1.31,-z,w*.56,.26,w*.46)
  cube(p,gilt,x,top+1.5,-z,w*.65,.14,w*.49)
  for(let k=0;k<3;k++){
   const span=w*(.478-.11*k)
   cube(p,ochre,x,top+1.65+.146*k,-z,span,.146,span*.864)
  }
  mesh(p,gem,gold,x,top+2.24,-z,.235,.435,.235)
 }
 function ledge(p,z0,z1,sign){
  const n=Math.ceil((z1-z0)/1.28)
  for(let piece=0;piece<n;piece++){
   const from=mix(z0,z1,piece/n),to=mix(z0,z1,(piece+1)/n),z=(from+to)/2
   const rise=altitude(to-.001)-altitude(from+.001)
   const len=hypot(to-from,trail(to)-trail(from),rise)
   const band=group(p,trail(z)+3.38*sign,altitude(z),-z)
   band.rotation.order='YXZ'
   band.rotation.y=-Math.atan2(trail(to)-trail(from),to-from)
   band.rotation.x=Math.asin(rise/len)
   cube(band,ochre,0,-.23,0,.55,.6,len*.963)
   cube(band,jade,0,-.63,0,.59,.23,len)
   cube(band,gilt,0,-.468,0,.61,.074,len)
   cube(band,ochre,0,-1.06,0,.65,.62,len)
   // Worn courses stop short of takeoff and landing inlays.
   if(z>z0+.7&&z<z1-.7){
    const rows=1+Math.floor(1.43*(1+sin(z*.57+sign)))
    for(let row=0;row<rows;row++){
     const cap=row===rows-1
     const slab=mesh(band,rubble(z+row),stoneMat,.022*cos(z*12.+row),.2+.29*row,0,cap?.71:.61,.32,len*1.01)
     slab.rotation.y=.042*sin(z*13.+row)
     slab.rotation.z=.041*sin(z*15.+row)
    }
   }else if(piece%4===0){
    cube(band,stoneMat,0,.155,0,.58,.31,.62)
    cube(band,gilt,0,.335,0,.59,.064,.64)
   }
   if(piece%3!==0)edgeDetail(p,3,trail(z)+3.04*sign,altitude(z)-.035,z,range(.58,1.09),range(.33,.75),-sign*.6,range(.61,.94))
   if(piece%3===1)edgeDetail(p,1,trail(z)+3.54*sign,altitude(z)+.05,z,1.15,.94,-sign*.58,.96)
  }
 }
 // Long runs use separate batches so the draws behind the camera can be skipped.
 for(let i=1;i<banks.length;i++){
  const a=banks[i-1],b=banks[i]
  if(gaps.some(([x])=>x===a))continue
  for(let l=a;l<b;l+=11){
   const p=new T.Group(),u=min(b,l+11),z=(l+u)/2
   for(const d of sides)ledge(p,l,u,d)
   const count=Math.ceil((u-l)/4)
   for(let k=0;k<count;k++){
    const at=mix(l,u,(k+.5)/count),h=altitude(at)
    crag(p,trail(at),at,h-1.24,3.67,range(13,23),.7)
    for(let d of sides){
     const x=trail(at)+2.47*d
     cube(p,stoneMat,x,h-2.12,-at,1.18,2.95,1.12)
     cube(p,ochre,x,h-1.44,-at,1.66,.41,1.61)
     if(k%2===0)edgeDetail(p,3,x+d*1.12,h-.25,at,1.7,1.14,d*.68,.92)
    }
   }
   combine(p,l,u)
  }
 }
 const peaks=outer?Array.from({length:Math.ceil(finish/12)+1},(_,i)=>1+i*12):[1,14,25,35,43,55,64,79,91,103,115,131,144,155,166,177,185,196,207,220,231,244,259,273]
 for(const [i,z] of peaks.entries()){
  const dir=i%2?-1:1,x=trail(z)+dir*range(10,17)
  const summit=[-1.7,-3.6,1.11,-4.9,-5.1,.92,-.72][i%7],r=range(2.5,4.47),p=new T.Group()
  crag(p,x,z,summit,r,range(22,30))
  for(let j of sides)crag(p,x+j*r*.83,z+range(-3.3,3.4),summit-range(1.3,4.9),r*.72,22)
  if(i%3===1||i===14)crown(p,x,summit,z,4,4.6)
  else if(!frost&&!eclipse){
   palm(p,x,summit-.21,z,coral?6.65:4.81,-dir*2.22)
   if(coral)palm(p,x+dir*1.1,summit-.15,z+.85,4.89,dir*1.06)
  }
  for(let k=0;k<10;k++){
   const q=k*.6283
   edgeDetail(p,k%2,x+r*.413*cos(q),summit-.135,z+r*.421*sin(q),1.84,range(.76,1.69),range(-1,1),.79)
  }
  for(let j of sides){
   const offset=j*r*.76
   const peak=summit-1.23-2.87*abs(sin(i*4+j))
   crag(p,x+offset,z+r*.46,peak,r*.47,18,.84)
   if(frost||eclipse){
    for(let k=-2;k<=2;k++)edgeDetail(p,1,x+offset+k*.42,peak-.28,z+r*.46,1.26,range(.84,2.4),k*.46,1)
   }else{
    for(let k=0;k<5;k++)edgeDetail(p,k%2,x+offset+range(-.87,.87),peak-.16,z+r*.46+range(-.6,.6),2.47,range(1.42,2.14),range(-.59,.59),.98)
   }
  }
  combine(p,z-4,z+4)
 }
 // Gold-and-turquoise wing marks identify a glider launch. Solid gold
 // chevrons elsewhere on the trail always mean an ordinary jump.
 for(const [from,,type] of gaps){
  if(type!=='glide')continue
  const p=new T.Group(),g=group(p,trail(from-1.2),.041,-from+1.2)
  cube(g,stoneMat,0,-.005,.3,5.93,.036,2.91)
  cube(g,jade,0,.018,.3,5.86,.014,2.47)
  for(let z of [-1.1,1.56])cube(g,gilt,0,.025,z,5.93,.024,.146)
  for(const d of sides){
   for(let j=0;j<3;j++)cube(g,gilt,2.66*d,.047,.29+(j-1)*.63,.226,.018,.226).rotation.y=.7854
   for(let j=0;j<5;j++){
    const arm=cube(g,j%2?gold:ink,d*(.49+j*.37),.04,-.11+j*.116,.294,.015,1.26-j*.19)
    arm.rotation.y=d*.39
   }
  }
  cube(g,gold,0,.061,-.15,.62,.023,.62).rotation.y=PI*.25
  cube(g,jade,0,.079,-.15,.37,.023,.37).rotation.y=PI*.25
  combine(p,from-3,from)
 }
 for(const z of bars){
  const at=z-1.6,g=group(scene,trail(at),.037,-at)
  for(let d of sides){
   for(let i=0;i<2;i++)cube(g,ink,.212*d,0,i*.335,.55,.022,.097).rotation.y=d*.59
   cube(g,ink,1.44*d,0,.24,1.18,.022,.086)
  }
  patches.push({g,start:z-2,end:z})
 }
 // Bright copper sun discs repeat on the trailhead, the two air docks,
 // and on the high altar, where the crown turns behind the relic.
 function sunDisk(p,x,y,z,r){
  const seal=group(p,x,y,z)
  seal.scale.setScalar(r)
  mesh(seal,disc3,jade,0,0,-.064,.74,.18,.74).rotation.x=PI/2
  mesh(seal,disc3,gilt,0,0,.064,.59,.097,.59).rotation.x=PI/2
  mesh(seal,new T.TorusGeometry(.635,.052,7,32),gold,0,0,.071)
  mesh(seal,new T.TorusGeometry(.491,.028,6,32),jade,0,0,.131)
  for(let i=0;i<20;i++){
   const a=i*PI/10
   mesh(seal,gem,i%2?gold:gilt,cos(a)*.817,sin(a)*.817,0,i%2?.218:.346,i%2?.062:.098,.093).rotation.z=a
   if(i%2===0)orb(seal,ink,cos(a)*.565,sin(a)*.565,.132,.032)
  }
  mesh(seal,gem,jade,0,0,.138,.457,.457,.13)
  mesh(seal,gem,sunOrb,0,0,.213,.321,.321,.098)
 }
 function obelisk(p,x,y,z,h,w,sign){
  const g=group(p,x,y,-z)
  for(let j=0;j<3;j++){
   const l=w*(1.52-j*.2)
   cube(g,j===1?jade:stoneMat,0,.14+.199*j,0,l,.208,l)
   cube(g,j===1?gilt:ochre,0,.236+.2*j,0,l*1.041,.042,l*1.041)
  }
  for(let j=0;j<4;j++){
   const span=(h-.44)/4
   mesh(g,rubble(z+j),stoneMat,0,.44+span*(j+.5),0,w,span+.033,w)
   if(j<3)cube(g,gilt,0,.44+span*(j+1),0,w*1.017,.031,w*1.017)
  }
  for(const side of [1,-1]){
   const face=group(g,0,0,0)
   if(side<0)face.rotation.y=-sign*PI/2
   cube(face,jade,0,(h+.47)/2,.504*w,.72*w,h-.67,.031)
   for(let j of [-1,1])cube(face,gilt,j*.33*w,(h+.47)/2,.544*w,.037*w,h-.72,.061)
   const panel=group(face,0,(h+.5)/2,w*.558)
   for(let j=-1;j<=1;j++){
    cube(panel,gilt,0,j*.45,0,.22*w,.22*w,.061).rotation.z=.7854
    cube(panel,j===0?ink:gold,0,j*.45,.042,.12*w,.12*w,.043).rotation.z=.7854
   }
  }
  for(const i of [0,.164,.24,.406]){
   let l=w*(1.14+(i===.24?.32:.02))
   cube(g,i===.164||i===.406?gilt:ochre,0,h+i,0,l,i===.164?.057:.16,l)
  }
  if(h>2.7)sunDisk(g,0,h+.99,0,w*.71)
  else mesh(g,gem,gold,0,h+.73,0,.24,.43,.24)
 }
 function streamer(p,x,y,z,side,shade,drop){
  const g=group(p,x,y,-z)
  rod(g,ochre,[0,-3.3,0],[0,.42,0],.046)
  rod(g,gilt,[-.12*side,0,0],[1.12*side,0,0],.044)
  orb(g,gold,1.1*side,0,0,.079)
  mesh(g,gem,gold,0,.55,0,.097,.219,.097)
  const cloth=group(scene,x+side*.08,y,-z)
  cloth.scale.x=side
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const positions=[],colors=[],uv=[],faces=[]
  const rows=35,cols=12
  for(let j=0;j<=rows;j++){
   const f=j/rows
   for(let i=0;i<=cols;i++){
    const u=i/cols,k=j*(cols+1)+i
    positions.push(u*.91+f*f*.31,-f*drop+.225*f**9*abs(2*u-1),f*f*.35+.04*sin(17*u))
    const diamond=abs(u-.5)+abs(f-.43)*2.18
    const accent=i===0||i===cols||j===1||j===rows-2||j===rows||diamond>.226&&diamond<.36
    const c=new T.Color(accent?0xf4ba50:diamond<.126?0xffdf9a:shade).multiplyScalar(.91+.153*sin(u*16))
    colors.push(c.r,c.g,c.b);uv.push(u,f)
    if(i&&j)faces.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1)
   }
  }
  const geo=new T.BufferGeometry()
  for(const [key,data] of [['position',positions],['color',colors],['uv',uv]])geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
  geo.setIndex(faces);geo.computeVertexNormals()
  mat.onBeforeCompile=shader=>{
   shader.uniforms.breeze=clock
   shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n float ripple=breeze*3.9-uv.y*6.8+uv.x*3.3; transformed.z+=uv.y*(.142*sin(ripple)+.042*sin(3.*ripple));transformed.x+=uv.y*uv.y*.142*cos(breeze*3.1+uv.y*1.6);')
  }
  mesh(cloth,geo,mat)
  patches.push({g:cloth,start:z,end:z})
 }
 const docks=gaps.filter(g=>g[2]==='glide').map(g=>g[0]-1.5)
 for(const z of outer||expert?[4.6,...flags.slice(1),...docks,finish-3]:[4.6,30,37.5,70.3,105.7,141,149.3,188,208.6,221,245,257.2]){
  const p=new T.Group(),dock=outer||expert?docks.includes(z):z===37.5||z===149.3
  for(const d of sides){
   const x=trail(z)+d*(dock?3.5:3.68),y=altitude(z),tall=z===4.6||z>finish-6
   const height=dock?1.96:tall?3.34:2.2
   obelisk(p,x,y-.19,z,height,tall?.97:.79,d)
   if(tall||dock||z===70.3||z===188){
    streamer(p,x+d*.432,y+height+.118,z,d,d<0?0xc3361a:0x036569,tall?2.51:1.98)
   }
   for(let i=0;i<3;i++)edgeDetail(p,i===1?1:0,x+d*range(-.4,.65),y-.04,z-.88+i*.51,1.41+i*.44,.86+i*.39,-d*1.1,.95)
  }
  combine(p,z-2,z+1)
 }
 for(const [l,r] of bridges){
  const p=new T.Group()
  for(const side of sides){
   const width=side*(bridgeWidth*.5+.068)
   for(let i=0;i<7;i++){
    const z=mix(l,r,i/6),x=trail(z)+width
    if(missingPlank(z))continue
    rod(p,timber,[x,-.32,-z],[x,1.02,-z],.071)
    for(let j=0;j<3;j++)mesh(p,pipe,ochre,x,.72+.066*j,-z,.088,.052,.088)
   }
   for(let y of [.26,.85,-.32]){
    let prev=null
    for(let i=0;i<=36;i++){
     const z=mix(l,r,i/36),x=trail(z)+width
     if(missingPlank(z)){prev=null;continue}
     const pt=[x,y-(y<0?.03:.125)*sin((i%6)/6*PI),-z]
     if(prev)rod(p,y<0?timber:ochre,prev,pt,y<0?.063:.027)
     prev=pt
    }
   }
  }
  combine(p,l,r)
 }
 for(const v of vines){
  const p=new T.Group(),z=v.s
  for(const d of sides){
   const x=trail(z)+d*4.61
   crag(p,x,z,-.17,1.57,24)
   obelisk(p,x,-.27,z,6.08,1.23,d)
   rod(p,timber,[x,4.04,-z],[x-d*1.97,6.74,-z],.16)
  }
  combine(p,z-2,z+2)
 }
 // Terraces and two colonnades continue beyond the pickup so that the
 // sanctuary grows out of the mountain as the player crosses the last gap.
 {
  const p=new T.Group(),z=finish,x=trail(z)
  for(let j=0;j<12;j++){
   const w=17-j*.64
   cube(p,stoneMat,x,.238*j,-z-5.8-j*.23,w,.246,8.7-.43*j)
   cube(p,j%3===0?gilt:ochre,x,.238*j+.12,-z-1.47-j*.445,w,.055,.094)
   if(j%2===0){
    for(const d of sides)edgeDetail(p,j%4===0?3:1,x+d*(w*.49-1.12),.238*j,-(-z-3-j*.445),1.65,1.12,-d*.53,.98)
   }
  }
  for(const d of sides){
   crag(p,x+d*5,z+5,-1.1,4.26,26)
   for(let i=0;i<3;i++)obelisk(p,x+d*(6.39-i*1.64),.15+i*.99,z+2.56+i*2.14,4.8-i*.29,1.22,d)
  }
  cube(p,ochre,x,7.65,-z-7.26,9.3,.76,2.11)
  cube(p,jade,x,7.91,-z-7.26,9.48,.28,2.16)
  cube(p,gilt,x,8.14,-z-7.26,9.71,.23,2.41)
  sunDisk(p,x,5.32,-z-6.22,2.92)
  combine(p,z-2,z+9)
 }
 const look=vec()
 panorama.wrapS=T.MirroredRepeatWrapping
 panorama.repeat.set(1,.905);panorama.needsUpdate=true
 return ()=>{
  const height=2*68*Math.tan(camera.fov*PI/360)
  const w=max(height*2.03,camera.aspect*height*1.016)
  bgPanel.scale.set(w,w*.5,1)
  bgPanel.position.copy(camera.position).add(vec(0,0,-68).applyQuaternion(camera.quaternion))
  camera.getWorldDirection(look)
  panorama.offset.set(Math.atan2(look.x,-look.z)/PI,.047+clamp((look.y+.229)*.209,-.045,.045))
 }
})()
// At the summit keep the explorer and his companion alive in the shot
// while the player chooses a destination. The hand drives the sunstone.
const summit=(()=>{
 const tray=$('panel'),starsRow=$('earnedStars')
 const original=prize.position.clone()
 let elapsed=0
 function restore(){
  if(!tray.classList.contains('summit'))return
  tray.classList.remove('summit')
  prize.scale.setScalar(1);prize.position.copy(original);prize.rotation.set(0,0,0)
  textAt('restart','Restart level')
  starsRow.hidden=true
 }
 function open(){
  elapsed=0;rig.hit=null;rest()
  s=finish-1;a=trail(finish);h=altitude(s);speed=lat=lift=roll=0
  held=climb=glide=null;on=true;started=false
  yaw=pitch=inspect=closeUp=0
  $('hud').hidden=true
  tray.classList.add('summit')
  textAt('label',!nextStage&&campaign.every(id=>book[id]?.clear)?'Expedition complete':coral?'Pearl recovered':frost?'Iceheart recovered':eclipse?'Crown recovered':'Sunstone recovered')
  textAt('restart','Play again')
  frame(0)
 }
 function frame(dt){
  t+=dt;elapsed+=dt
  const narrow=camera.aspect<1.05,phase=elapsed
  const rise=timed(phase,0,1.06),settle=timed(phase,1.1,3.26)
  const r=rig,p=r.pose,angle=PI+(narrow?.116:.286)+.035*sin(.77*phase)
  atEase(p,phase);r.heading=angle
  p[9]=.039+.201*(1-settle)+.046*sin(phase*.69)
  p[10]=-.231*(1-settle)-.028+.076*sin(phase*.74)
  p[11]=.045*sin(phase*.91)
  const blink=phase%4.36
  eyeClose.value=timed(blink,1.22,1.29)*timed(blink,1.422,1.30)
  moveActor()
  // Bend the elbow out and let the forearm settle palm up.
  const goal=vec(-.364,1.13+.16*rise+.018*sin(phase*2),.393)
  const handTurn=quat(-1.54,0,1.41,'ZXY')
  p[35]=.28
  arm(p,-1,'R',24,{goal,pole:vec(-.74,-1,-.32),angle:handTurn,weight:1})
  const palm=offset(bones.RHand,0,-.076,0).applyQuaternion(turn.quaternion).add(turn.position)
  const height=(narrow?3.43:2.15)+.19*(1-rise)+.029*sin(phase*.57)
  const dist=.5*height/Math.tan(camera.fov*PI/360)
  const cx=a-height*(narrow?-.014:.191*camera.aspect)
  const cy=h+(narrow?.437:1.117)
  camera.position.set(cx,cy+.12,-s+dist)
  camera.lookAt(cx,cy,-s)
  scenery(s)
  // Any unclaimed coin between the camera and the hand would obscure the relic.
  for(const token of tokens)if(token.s<s)token.g.visible=false
  prize.position.copy(palm)
  prize.position.y+=.293+.023*sin(phase*3.1)
  prize.scale.setScalar(.196+.058*rise)
  prize.rotation.set(-.09,.63*sin(phase*2.19),.096*sin(phase))
  pico.visible=true;pico.scale.setScalar(.57)
  pico.rotation.y=-1.05-.21*sin(phase*.77)
  pico.position.set(a+.49+.113*sin(phase*1.81),h+1.629+.087*sin(phase*3.3),-s-.312+.152*cos(phase*1.41))
  flyPico(phase+2.4)
  renderIsland()
 }
 return {open,frame,restore}
})()
