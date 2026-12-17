'use strict'
let loadReady;const readyForScene=new Promise(resolve=>loadReady=resolve)
const manager=new T.LoadingManager(loadReady),loader=new T.TextureLoader(manager)
manager.onProgress=(_,n,total)=>{$('load').value=n/total}
function tex(name){
 let a=loader.load(name+'.png');a.colorSpace=T.SRGBColorSpace;a.anisotropy=lite?1:4
 return a
}
const panorama=tex(practice?'jungle':chapter),plants=tex('plants'),crown=ridge?null:tex('crown')
const tiles=Array.from({length:4},()=>new T.CanvasTexture(document.createElement('canvas')))
loader.load('materials.png',a=>{
 tiles.forEach((tile,i)=>{
  let c=tile.image;c.width=c.height=768
  const w=a.image.width/2,h=a.image.height/2,ctx=c.getContext('2d')
  if(i===2){ctx.translate(768,0);ctx.rotate(PI/2)}
  ctx.drawImage(a.image,(i%2)*w+8,F(i/2)*h+8,w-16,h-16,0,0,768,768)
  tile.colorSpace=T.SRGBColorSpace;tile.wrapS=tile.wrapT=T.MirroredRepeatWrapping
  tile.anisotropy=lite?1:4;tile.needsUpdate=true
 })
})
// Sun flecks in world space, including fine leaf shadows on low-power devices.
const shadeCanvas=document.createElement('canvas');shadeCanvas.width=shadeCanvas.height=512
const ctx=shadeCanvas.getContext('2d')
ctx.fillStyle='white';ctx.fillRect(0,0,512,512)
for(let i=0;i<80;i++){
 const u=range(0,512),w=range(0,512)
 for(let j=0;j<125;j++){
  ctx.fillStyle='rgba(0,0,0,.26)';ctx.beginPath()
  ctx.ellipse(u+range(-45,45),w+range(-42,42),range(2,12),range(2,8),random()*PI,0,tau);ctx.fill()
 }
}
const flecks=new T.CanvasTexture(shadeCanvas);flecks.wrapS=flecks.wrapT=T.MirroredRepeatWrapping
const clock={value:0}
const surfaces=surfaceLibrary(loader,tiles,flecks,clock,panorama)
const {road:earthMat,stone:stoneMat,bark:barkMat,timber,moss:greenMat}=surfaces
const path=stoneMat.map,fronds=palmMaterial()
const leafMat=new T.MeshBasicMaterial({map:plants,alphaTest:.39,side:T.DoubleSide,vertexColors:true})
const crownMat=new T.MeshBasicMaterial({map:crown,alphaTest:.36,side:T.DoubleSide,vertexColors:true})
// Open a narrow line of sight through foreground fronds when the player
// swings the camera sideways. Leaves beyond the character stay untouched.
const sightline={value:vec()}
for(const leaves of [leafMat,crownMat]){
 leaves.onBeforeCompile=shader=>{
  shader.uniforms.sightline=sightline;shader.uniforms.breeze=clock
  shader.vertexShader='varying vec3 clearance; uniform vec3 sightline;uniform float breeze;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float wind=sin(position.x*.46+position.z*.7+1.48*breeze)+.37*cos(2.6*breeze-position.z*1.7);
     transformed.xz+=vec2(.067,.038)*wind*color.g;
    `).replace('#include <project_vertex>',`
    #include <project_vertex>
    vec3 path=sightline-cameraPosition;
    vec3 pt=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;
    float along=dot(pt,path)/max(.0001,dot(path,path));
    vec3 perpendicular=pt-along*path;
    clearance=vec3(perpendicular.y, dot(perpendicular,normalize(vec3(path.z,0.,-path.x))),along);`)
  shader.fragmentShader='varying vec3 clearance;\n'+shader.fragmentShader.replace('#include <alphatest_fragment>',`
   #include <alphatest_fragment>
   if(clearance.z<.98){
    float edge=length(clearance.xy*vec2(.82,1.)) - mix(1.26,.84,clamp(clearance.z,0.,1.));
    float mask=max(edge,(clearance.z-.91)*5.);
    if(mask<.28){
     float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
     if(smoothstep(-.07,.28,mask)<grain)discard;
    }
   }`)
 }
}
if(later){
 earthMat.color.setHex(falls?0x8daedb:0x918686)
 leafMat.color.setHex(falls?0x4c87a4:0xb25630)
 crownMat.color.setHex(falls?0x4b7390:0x652a1f)
 greenMat.color.setHex(falls?0x5ea0bc:0x8d5844)
 stoneMat.color.setHex(falls?0x8caabf:0x867573)
 if(temple)greenMat.map=tiles[0]
}
if(ridge){
 earthMat.color.setHex(coral?0xffeac9:frost?0xc1dfff:eclipse?0x9d7479:0xddcec1)
 greenMat.color.setHex(frost?0xbce9ff:eclipse?0xb34624:0xa6ac75)
 stoneMat.color.setHex(frost?0x88acd6:eclipse?0x5c495b:0xb2a69c)
}
const black=new T.MeshBasicMaterial({color:0x100d08}),shine=new T.MeshBasicMaterial({color:0xffce62})
const bgPanel=mesh(scene,new T.PlaneGeometry(1,1),islandSky(),0,0,0,190,100,1);bgPanel.castShadow=false;bgPanel.renderOrder=15;bgPanel.layers.enable(1)
const patches=[],flat=new T.PlaneGeometry(1,1),relics=makeRelics()
function cube(p,m,a,b,c,w,h,d){return mesh(p,unit,m,a,b,c,w,h,d)}
// Batch each stretch of forest by material. Keep shadows near the player.
function combine(p,start,end){
 p.updateMatrixWorld(true)
 const chunks=new Map()
 p.traverse(m=>{
  if(!m.isMesh)return
  let key=m.material
  if(!chunks.has(key))chunks.set(key,{position:[],normal:[],uv:[],color:[],index:[]})
  const stone=key===stoneMat
  const offsetU=stone?sin(m.matrixWorld.elements[12]*29.+m.matrixWorld.elements[13]*5.3):0
  const offsetV=stone?sin(m.matrixWorld.elements[14]*7.+m.matrixWorld.elements[13]*9.4):0
  const buf=chunks.get(key),geo=m.geometry,att=geo.attributes,nm=new T.Matrix3().getNormalMatrix(m.matrixWorld),v=vec(),offset=buf.position.length/3
  for(let i=0;i<att.position.count;i++){
   v.fromBufferAttribute(att.position,i).applyMatrix4(m.matrixWorld);buf.position.push(v.x,v.y,v.z)
   v.fromBufferAttribute(att.normal,i).applyNormalMatrix(nm);buf.normal.push(v.x,v.y,v.z)
   buf.uv.push(att.uv.getX(i)+offsetU,att.uv.getY(i)+offsetV)
   if(key.vertexColors)buf.color.push(att.color.getX(i),att.color.getY(i),att.color.getZ(i))
  }
  if(geo.index)for(let i of geo.index.array)buf.index.push(offset+i)
  else for(let i=0;i<att.position.count;i++)buf.index.push(offset+i)
 })
 const g=group(scene)
 for(let [m,b] of chunks){
  let geo=new T.BufferGeometry()
  for(let k of ['position','normal','uv','color'])if(b[k].length)geo.setAttribute(k,new T.Float32BufferAttribute(b[k],k==='uv'?2:3))
  geo.setIndex(b.index)
  const part=mesh(g,geo,m);part.layers.enable(1);part.castShadow=m===stoneMat||m===barkMat||m===timber||m===fronds
 }
 patches.push({g,start,end})
 return g
}
function floorGeo(start,end){
 const n=40,rows=Math.ceil((end-start)*3),geo=new T.PlaneGeometry(1,1,n,rows),{position:p,uv}=geo.attributes,colors=[]
 for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
  let s=mix(end,start,j/rows),dx=(i/n-.5)*(ridge?7.3:causeway?7.1:15),a=trail(s)+dx,z=-s,k=j*(n+1)+i
  let edge=abs(dx+sin(s*1.6)*.23+sin(s*.6)*.35)
  let h=altitude(min(s,end-.0001))+.022*sin(a*3+s)*cos(s*3)+ease((abs(dx)-3)/3)*range(.05,.65)
  p.setXYZ(k,a,h,z);uv.setXY(k,a*surfaces.scale,s*surfaces.scale)
  if(ridge)edge=max(0,edge*.75-.36)
  colors.push((1-.79*ease((edge-1.2)/3.2))*range(.86,1.1),clamp((edge-1.05)*.54+range(-.23,.23),0,1),dx)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo
}
// At the takeoff edge, light inlays show where the floor ends.
for(const [lip] of jumps){
 const broken=breaks.some(([l])=>l===lip)
 const g=group(scene,trail(lip),altitude(lip)+.032,-lip+.095)
 for(let side of [-1,1]){
  if(!broken)mesh(g,unit,shine,1.74*side,0,0,2.1,.025,.095).castShadow=false
  else mesh(g,unit,shine,.45*side,0,0,.88,.049,.13).castShadow=false
  for(let i=0;i<2;i++){
   const arm=mesh(g,unit,shine,.18*side,0,i*.25+.13,.44,.028,.092)
   arm.rotation.y=-side*.57;arm.castShadow=false
  }
 }
 patches.push({g,start:lip,end:lip})
}
const banks=[-13,...gaps.flatMap(([a,b])=>[a,b]),...rises,finish+12].sort((a,b)=>a-b)
for(let i=1;i<banks.length;i++){
 const a=banks[i-1],b=banks[i]
 if(gaps.some(([l])=>l===a))continue
 const p=new T.Group()
 mesh(p,floorGeo(a,b),earthMat)
 for(const [s,d] of [[a,1],[b,-1]]){
  const h=altitude(s+d*.001)
  for(let j=practice?-4:-2;j<=(practice?4:2);j++){
   cube(p,stoneMat,trail(s)+j*(ridge?1.46:causeway?1.42:1.72),h-1.42,-s-.42*d,ridge?1.46:causeway?1.42:1.72,2.8,.84)
   cube(p,greenMat,trail(s)+j*(ridge?1.46:causeway?1.42:1.72),h-.102,-s-.2*d,ridge?1.46:causeway?1.42:1.72,.16,.45)
  }
 }
 combine(p,a,b)
}
function foliage(p,i,a,h,s,w,height,angle,tint){
 // Keep foreground fronds clear of the first pair of fire bowls.
 if(causeway&&i!==4&&s<6&&height>1){
  height*=.55
  w*=.56
 }
 const segments=i===4?4:height>.8?3:1
 const geo=new T.PlaneGeometry(w,height,segments,segments),{position,uv}=geo.attributes,c=[]
 let reverse=random()<.5
 for(let j=0;j<uv.count;j++){
  let u=uv.getX(j),v=uv.getY(j)
  const z=height*(.21*sin(u*PI)*sin(v*PI)+.18*(v-.3)*(v-.3))
  position.setZ(j,z)
  if(reverse)u=1-u
  if(i!==4)uv.setXY(j,(i%2+.035+.93*u)/2,(1-F(i/2)+.05+.91*v)/2)
  else uv.setX(j,u)
  const l=tint*(.27+.71*v)*(i===3?.78:1.)*(.84+.15*sin(8*u+3*v+a))
  c.push(l*.95,l,l*.93)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(c,3))
 mesh(p,geo,i===4?crownMat:leafMat,a,h+height*.48,-s).rotation.y=angle
}
function limb(p,A,B,r1,r2){
 let geo=new T.CylinderGeometry(r2,r1,1,9,1,true)
 const uv=geo.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*max(1,Math.round(PI*(r1+r2)*.4)),uv.getY(i)*A.distanceTo(B)*.44)
 let m=mesh(p,geo,barkMat)
 aim(m,A,B,1)
}
function giant(p,a,s,d){
 const r=range(.58,1.38),h=range(8,14),b=vec(a,-1,-s),mid=vec(a+range(-.7,.7),3.7,-s+.4),top=vec(a+range(-1,1),h,-s)
 limb(p,b,mid.clone().lerp(b,-.08),r*1.4,r*.74);limb(p,mid.clone().lerp(b,.05),top,r*.74,r*.43)
 for(let k=0;k<6;k++){
  let q=k*1.047,pt=vec(a+cos(q)*r*2.45,-.12,-s+sin(q)*r*2.45)
  limb(p,pt,b.clone().lerp(mid,.7),r*.31,r*.54)
 }
 for(let k of [-1,1]){
  let elbow=vec(a+k*range(1.4,3),h*.72,-s+range(-1,1)),end=vec(a+k*range(3,6),h,-s+range(-2,2))
  limb(p,mid.clone().lerp(top,.19),elbow,.43,.3);limb(p,elbow,end,.31,.09)
  for(let j=0;j<4;j++){
   let pt=elbow.clone().lerp(end,random()),tail=pt.clone().add(vec(.15,-range(1.5,5),0))
   limb(p,pt,tail,range(.016,.055),.012)
  }
 }
 foliage(p,4,a,h*.45,s,range(12,17),range(8,13),range(-.5,.5),range(.36,.95))
}
function column(p,a,h,s,n){
 if(causeway)mesh(p,rubble(a),stoneMat,a,(h-1.5)/2,-s,1.53,h+1.69,1.56)
 for(let i=0;i<n;i++){
  let w=i===0||i===n-1?1.34:1.02
  mesh(p,rubble(i+s),stoneMat,a+.06*cos(s+i),h+i*.74+.37,-s,w,.77,w).rotation.y=range(-.12,.12)
 }
 cube(p,greenMat,a,h+.74*n,-s,1.35,.12,1.35)
 foliage(p,0,a,h+.74*n,s,.95,.67,0,.8)
}
// Broken parapets share the existing stone batch. Avoid the playable
// lane (±2.86 m), bridge spans and changes in floor height.
function parapet(p,start,side){
 for(let j=0;j<8;j++){
  const d=start+j+.5
  if(gaps.some(([l,u])=>d>l-.6&&d<u+.6)||rises.some(r=>abs(r-d)<.6))continue
  const wear=sin(d*.67+side*2)+.55*sin(d*1.31)
  const courses=creek&&side<0&&wear<.84?1:wear<-.98?0:wear<-.5?1:wear<.54?2:wear<1.15?3:5
  const angle=Math.atan(trail(d+.5)-trail(d-.5))
  const x=trail(d)+side*3.46,y=altitude(d)
  const pier=mesh(p,rubble(d),stoneMat,x,y-1,-d,.83,2.11,1.15/cos(angle))
  pier.rotation.y=-angle
  for(let k=0;k<courses;k++){
   const cap=k===courses-1
   const block=mesh(p,rubble(k+d),stoneMat,x+.043*sin(d+k),y+.126+k*.32,-d,cap?.71:.64,.35,1.055/cos(angle))
   block.rotation.y=-angle+.038*sin(d*33+k)
   block.rotation.z=.042*cos(d*17+k)
  }
 }
}
if(!ridge)for(let start=-12;start<finish+14;start+=8){
 const p=new T.Group()
 for(let d of [-1,1]){
  for(let j=0;j<2;j++){
   let s=start+j*3.9+range(0,2),a=trail(s)+d*range(5.7,8)
   if(temple){
    if(j===0)column(p,a,-1,s,Math.floor(range(3,10)))
    continue
   }
   if(falls&&d<0&&start%24!==4)continue
   giant(p,causeway?a+d*(later?6:d===-1?15:9):a,s,d)
   if(!creek&&!falls||d>0)foliage(p,4,a+d*(causeway?15:5),-2,s,16,12,-d*.96,.39)
  }
  for(let j=0;j<(causeway?5:14);j++){
   let s=start+random()*8,a=trail(s)+d*range(4.6,7.6)
   if(causeway)a+=d*(later?3:creek?6:5)
   let h=range(.65,causeway?2.11:4.8)
   mesh(p,rock,stoneMat,a,-.34,-s,range(.8,2.2),h,range(.8,2.3)).rotation.y=random()*PI
   if(!temple)foliage(p,pick([0,2]),a,.1,s,h*1.56,h*1.11,-d*range(.2,1.15),range(.44,.86))
  }
  for(let j=0;j<(temple?6:56);j++){
   let s=start+random()*8,r=range(2.18,4.85),a=trail(s)+d*r
   if(gaps.some(([l,u])=>s>l&&s<u))continue
   let i=r<3.25?3:pick([0,1,2,3,0,2]),h=(r-1.95)*range(.27,.84)
   if(causeway&&r>3.25)a+=d*(later?5.6:creek?7:5.5)
   else if(causeway)h*=.62
   foliage(p,i,a,altitude(s)-.07,s,h*range(1,1.73),h,-d*range(0,1.28),range(.52,1.15))
  }
  if(causeway){
   parapet(p,start,d)
   shoreline(p,start,d)
  }
 }
 combine(p,start,start+8)
}
if(!ridge)for(let s of practice?[finish]:later||expert?[...flags.slice(1),finish]:creek?[28,39,57,80,92,112,128,finish]:[21,36,57,71,88,106,finish]){
 const p=new T.Group(),exit=s===finish
 const arch=exit||later||expert||[21,28,57,106,112].includes(s)
 for(const d of [-1,1]){
  column(p,trail(s)+d*3.54,altitude(s)-.27,s,arch?5:d===1?4:3)
  if(arch)column(p,trail(s)+d*4.99,-.45,s+1,4)
 }
 if(arch)relics.header(p,trail(s),altitude(s),s,exit)
 combine(p,s,s+1)
}
// Moving landmarks and hazards
const contact=mesh(scene,flat,radial(0x130903,.87),0,0,0,1.45,1.13);contact.castShadow=false;contact.rotation.x=-PI/2
const lightHalo=radial(0xffb413,.21);lightHalo.blending=T.AdditiveBlending
const brass=new T.MeshPhongMaterial({color:0xffbc35,emissive:0x994209,shininess:29})
const tokens=treasures.map(([s,d])=>{
 const gap=gaps.find(([a,b])=>s>a&&s<b),height=altitude(s)+(gap&&gap[2]!=='bridge'?1.66:.9)
 const g=group(scene,trail(s)+d,height,-s),ring=group(g)
 mesh(ring,disc3,brass,0,0,0,.26,.082,.26).rotation.x=PI/2
 for(let side of [-1,1]){
  mesh(ring,new T.TorusGeometry(.223,.021,6,24),shine,0,0,.042*side)
  mesh(ring,gem,new T.MeshBasicMaterial({color:0xffefb9}),0,0,.049*side,.095,.153,.038)
 }
 const halo=mesh(g,flat,lightHalo,0,0,.01,1.38,1.38);halo.castShadow=false
 return {s,g,height,halo,ring,got:false}
})
const check=flags.slice(1).map(s=>{
 let g=group(scene,trail(s)-2.36,altitude(s),-s)
 mesh(g,pipe,timber,0,1.24,0,.054,2.48,.054);orb(g,shine,0,2.53,0,.093)
 const flag=group(g,0,2.35)
 const cloth=cube(flag,0xd83917,.55,-.32,0,1.1,.65,.024)
 cube(flag,shine,.56,-.32,.019,.28,.28,.05).rotation.z=PI/4
 // Give the flag its own paints so clearing the camera never fades a coin
 // or the timber of a nearby bridge.
 const paints=[]
 g.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  o.material=m.clone()
  o.material.onBeforeCompile=m.onBeforeCompile
  o.material.customProgramCacheKey=m.customProgramCacheKey
  paints.push(o.material)
 })
 return {s,g,flag,cloth,paints,active:null}
})
const traps=pits.map(makePit)
const trunks=bars.map(s=>{
 let g=group(scene,trail(s),altitude(s),-s)
 mesh(g,pipe,barkMat,0,1.4,0,.31,8,.31).rotation.z=PI/2
 for(let j of [-1,1]){
  rod(g,timber,[j*2.95,0,0],[j*3.2,2,0],.21)
  for(let i=0;i<3;i++)mesh(g,pipe,practice||ridge?0x54d9ad:0xdb8c36,j*(2.45-i*.12),1.4,0,.33,.07,.33).rotation.z=PI/2
 }
 return {s,g}
})
const vines=gaps.filter(g=>g[2]==='vine').map(([a,b])=>{
 const s=(a+b)/2,h=altitude(a),g=group(scene,trail(s),h+6.6,-s),cord=group(g)
 mesh(g,pipe,barkMat,0,.15,0,.37,16,.37).rotation.z=PI/2
 // Twisted fibres and a leather-wrapped grip. The marker retracts on catch.
 sculpt(cord,p=>{
  rod(p,0x6c4321,[0,0,0],[0,-5.405,0],.036)
  const fibres=Array.from({length:237},(_,i)=>vec(.029*sin(i*.81),-i*.0218,.029*cos(i*.81)))
  mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(fibres),232,.012,5,false),0xb08e51)
  rod(p,0x632d1c,[0,-4.95,0],[0,-5.41,0],.038)
  for(let i=0;i<14;i++)mesh(p,pipe,i===0||i>11?0xc3852f:0x9f5734,0,-4.978-i*.031,0,.041,.025,.041).rotation.z=.093
  orb(p,0x623515,0,-5.421,0,.061,.046,.061)
 })
 const marker=group(cord,0,-5.19)
 sculpt(marker,p=>{for(let i=0;i<5;i++)orb(p,i%2?0xd26222:0xffbc38,0,.16-i*.081,0,.089,.046,.089)})
 mesh(marker,flat,lightHalo,0,0,0,1.1,1.1).castShadow=false
 return {a,b,s,h,g,cord,marker}
})
const animals=beastsAt.map(([s,d])=>{
 let {root,snout}=crocodile()
 root.position.set(trail(s)+d,altitude(s),-s);root.rotation.y=d>0?PI:0;root.scale.setScalar(.065)
 return {root,snout,s}
})
// These asymmetric temple doors close one half of the trail. The striped
// wall ends at the same lateral offset used by the crossing test. Lights
// on both faces also point the way when a player goes back for a coin.
const doors=gates.map(([d,side])=>{
 const p=new T.Group(),wall=group(p,trail(d),altitude(d),-d)
 const edge=gateEdge-.14,mid=(edge-3.62)*side/2,width=3.62+edge
 const verdigris=mat(0x133c3c),alloy=mat(0xb06a31,21)
 const signal=new T.MeshBasicMaterial({color:0x67ffdd})
 const lacquer=mat(0x602117),rim=new T.MeshBasicMaterial({color:0xff782d})
 for(let i=0;i<4;i++){
  cube(wall,stoneMat,mid,i*.78+.26,0,width,.765,.78)
  for(const dir of [-1,1]){
   const x=mid+dir*side*(width*.5-.23)
   cube(wall,verdigris,x,i*.78+.26,0,.42,.75,.96)
   cube(wall,alloy,x,i*.78+.586,0,.46,.09,1)
  }
 }
 for(const [y,w] of [[.1,.35],[2.94,.22],[3.14,.12]]){
  cube(wall,stoneMat,mid,y,0,width+w,w+.025,1+w)
  cube(wall,alloy,mid,y+w*.5,0,width+w+.045,.059,1.06+w)
 }
 const beam=edge*side
 cube(wall,rim,beam,1.51,0,.075,2.66,.97)
 cube(wall,verdigris,mid,1.55,0,width-.85,1.48,.86)
 for(const face of [-1,1]){
  const panel=group(wall,mid,1.55,face*.46)
  cube(panel,lacquer,0,0,0,width-1.22,1.22,.069)
  for(const dir of [-1,1])cube(panel,alloy,0,.63*dir,0,width-1.13,.067,.083)
  for(const j of [-1,0,1])for(const dir of [-1,1]){
   const arm=cube(panel,signal,j*.64,.21*dir,.061*face,.58,.135,.075)
   arm.rotation.z=-dir*side*.94
  }
 }
 // A bright threshold and two small inlays mark the traversable side.
 const x=side*(edge+3.28)/2
 cube(wall,verdigris,side*3.42,1.47,0,.38,3.14,.69)
 for(const y of [.2,1.54,2.91])cube(wall,alloy,side*3.42,y,0,.48,.16,.8)
 cube(wall,signal,side*3.22,1.54,0,.058,2.52,.72)
 cube(wall,signal,x,.04,0,3.28-edge,.043,.15)
 for(let j=0;j<2;j++)for(const dir of [-1,1]){
  const z=d-1.1-j*.59
  cube(p,signal,trail(z)+x+.24*dir,altitude(z)+.049,-z,.64,.042,.12).rotation.y=-dir*.61
 }
 return {d,side,g:combine(p,d-2,d+1)}
})
const planks=[]
for(let [begin,end] of bridges){
 for(let j=0;j<(end-begin)*2;j++){
  const s=begin+.25+.5*j
  if(missingPlank(s))continue
  const g=group(scene,trail(s),altitude(s),-s)
  cube(g,timber,0,-.12,0,bridgeWidth,.24,.465)
  for(let d of [-1,1])mesh(g,pipe,0x634522,d*(bridgeWidth/2-.24),-.16,0,.097,.57,.097).rotation.x=PI/2
  planks.push({s,g,age:0,begin})
 }
}
const prize=group(scene,trail(finish),1.4,-finish)
mesh(prize,gem,new T.MeshPhongMaterial({color:coral?0xfffafa:frost?0x62eeff:eclipse?0xff5637:ridge?0xffd44a:temple?0xff5428:falls?0x40caff:0x32ffcc,emissive:coral?0x249f96:frost?0x206cff:eclipse?0xff2301:ridge?0xff6801:temple?0xfe2a04:falls?0x0041ff:0x078572,shininess:48}),0,0,0,.49,.73,.49)
mesh(prize,new T.TorusGeometry(.89,.043,8,36),shine)
mesh(prize,flat,radial(ridge?0xffe474:temple?0xff9220:falls?0x1dbbff:0x6bffdf,.65),0,0,-.2,4,4)
const {river,reflect:reflectWater,reef}=makeWater()
const motes=new T.BufferGeometry(),specks=[]
for(let i=0;i<290;i++)specks.push(range(-5,5),range(.18,5),range(-22,14))
motes.setAttribute('position',new T.Float32BufferAttribute(specks,3))
const dust=new T.Points(motes,new T.PointsMaterial({map:radial(0xffffff,1).map,size:frost?.096:.047,opacity:.81,color:frost?0xf1ffff:temple||eclipse?0xff7323:falls?0x6becff:0xffedb0,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
scene.add(dust)
// The scout shares the close opening shot. Its two wing joints fold on
// recovery, with the long flight feathers lagging the shoulder downstroke.
const pico=group(scene),wings=[],picoHead=group(pico,0,.097,-.209),picoTail=group(pico,0,.018,.155)
function featherBatch(parent,paint){
 const positions=[],colors=[],indices=[]
 function feather(start,end,width,shade,band,arch=.012){
  const A=vec(...start),B=vec(...end)
  const axis=B.clone().sub(A).normalize()
  const across=vec(axis.z,0,-axis.x).normalize(),tip=new T.Color(shade),base=new T.Color(band)
  const j=positions.length/3
  for(let l=0;l<=6;l++){
   const t=l/6,r=width*(.32+.68*min(1,t*3))*Math.pow(max(.00015,1-t*t*t),.48)
   const mid=A.clone().lerp(B,t)
   const tone=base.clone().lerp(tip,ease((t-.29)*1.45))
   for(let n=-1;n<=1;n++){
    const v=mid.clone().addScaledVector(across,r*n)
    v.y+=sin(t*PI)*arch-abs(n)*r*.164
    positions.push(v.x,v.y,v.z)
    const light=(n===0?1.14:n<0?.76:.56)*(.76+.27*min(1,3*t))
    colors.push(tone.r*light,tone.g*light,tone.b*light)
    const k=j+l*3+n+1
    if(l&&n>-1)indices.push(k-4,k-1,k,k-4,k,k-3)
   }
  }
 }
 paint(feather)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.setIndex(indices);geo.computeVertexNormals()
 mesh(parent,geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}
sculpt(pico,g=>{
 const breast=orb(g,0xb41e0e,0,0,-.008,.104,.108,.238)
 breast.rotation.x=.18
 orb(g,0xbe1609,0,.038,-.134,.096,.112,.139).rotation.x=.34
 orb(g,0x8e190e,0,.044,.019,.103,.084,.17)
 for(let d of [-1,1]){
  orb(g,0x8e1b10,.042*d,-.059,.076,.046,.045,.084)
  orb(g,0x464036,.048*d,-.083,.128,.019,.017,.049)
  for(let j=-1;j<=1;j++)orb(g,0x2f2c29,(.049+j*.011)*d,-.09,.155,.006,.011,.033)
 }
})
sculpt(picoHead,g=>{
 orb(g,0xd92313,0,.0,0,.079,.085,.094)
 orb(g,0xe02b13,0,.02,-.005,.077,.069,.088)
 // The upper bill curves over a shorter, dark lower mandible.
 const beak=new T.LatheGeometry([[.004,-.055],[.026,-.04],[.041,-.019],[.042,.014],[.032,.032],[.013,.048],[.002,.05]].map(([r,y])=>new T.Vector2(r,y)),16)
 const p=beak.attributes.position
 for(let i=0;i<p.count;i++){
  let height=p.getY(i),curve=(.05-height)/.105
  p.setXYZ(i,p.getX(i)*.84,height,p.getZ(i)*1.13-.047*ease(curve*1.1))
 }
 beak.computeVertexNormals()
 mesh(g,beak,0xe2c998,0,.004,-.071)
 orb(g,0x261d19,0,-.029,-.083,.034,.029,.042)
 for(let d of [-1,1]){
  const skin=orb(g,0xedd4ae,d*.057,.003,-.039,.019,.043,.057)
  skin.rotation.y=-d*.68
  orb(g,0x181819,d*.069,.009,-.044,.012,.013,.014)
  orb(g,0xf9cd78,d*.076,.01,-.047,.008,.011,.011)
  orb(g,0x171716,d*.081,.01,-.048,.005,.0075,.0071)
  orb(g,0xfffeef,d*.085,.013,-.05,.0019)
  orb(g,0x5d3727,d*.026,.031,-.108,.0045,.003,.006)
  for(let i=0;i<4;i++){
   const streak=orb(g,0xb56747,d*(.067-i*.002),-.007-i*.006,-.041,.004,.0016,.024-i*.002)
   streak.rotation.y=-d*.64;streak.rotation.x=.21
  }
 }
})
featherBatch(picoTail,feather=>{
 for(let i=-5;i<=5;i++){
  const w=abs(i)/5
  feather([i*.011,0,0],[i*.021,-.052-.13*w,.507-.265*w],.021,w>.49?0x0d5da0:0x731315,w>.71?0x1779ab:0xd32714,-.008)
 }
})
for(const d of [-1,1]){
 const wing=group(pico,d*.064,.055,-.108),hand=group(wing,.248*d,.026,-.023)
 wings.push({wing,hand,d})
 featherBatch(wing,feather=>{
  for(let i=0;i<=10;i++){
   const u=i/10
   feather([(.012+.219*u)*d,.026*u,0],[(.036+.253*u)*d,-.023+.027*u,.299-.065*u],.036,0x124885,0x237396)
   feather([(.012+.235*u)*d,.004+.023*u,.012],[(.021+.228*u)*d,.012+.016*u,.214-.04*u],.033,0xeb9514,0xffc42c)
   feather([.232*d*u,.017+.023*u,-.048],[(.018+.213*u)*d,.023+.022*u,.128-.022*u],.032,0xb40c08,0xff4320)
   feather([.245*d*u,-.01+.015*u,-.039],[.235*d*u,-.021+.018*u,.148-.02*u],.034,0xaf1906,0xdb4017,-.015)
  }
 })
 featherBatch(hand,feather=>{
  for(let i=0;i<11;i++){
   const u=i/10
   feather([.109*u*d,.004,.019],[d*(.047+.303*sin(u*1.29)),-.048*u,.264-.21*u],.025-.01*u,0x132b50,0x1574af,-.018*u)
   feather([.145*u*d,.01,-.012],[d*(.041+.216*u),.003-.031*u,.187-.117*u],.029-.018*u,0x075288,0x0992a6)
   if(i<7)feather([.1*d*u,.017,-.031],[d*(.026+.206*u),.009,.144-.09*u],.025,0xe59511,0xefbb19)
   if(i<6)feather([.17*d*u,.023,-.046],[d*(.031+.174*u),.021,.071-.042*u],.025,0xba1912,0xf93b17)
  }
 })
}
function flyPico(q){
 const beat=q*21.6+.57*sin(q*2.9)
 const glide=.52*ease((q-3)/.86)*ease((6.1-q)/.69)
 for(const {wing,hand,d} of wings){
  wing.rotation.z=d*(.15+(.79-glide)*sin(beat))
  wing.rotation.x=.12+.226*cos(beat)
  hand.rotation.z=d*(-.22+(.51-glide*.58)*sin(beat-.86))
  hand.rotation.y=-d*(.18+.32*cos(beat-.38))
 }
 pico.rotation.x=.17+.115*sin(q*2.9)-.13*timed(q,1,3.9)
 pico.rotation.z=.091*sin(q*2.3)
 picoTail.rotation.x=.122+.16*sin(q*2-.37)
 picoHead.rotation.y=.11*sin(q*3.6)+.09*cos(q*1.38)
 picoHead.rotation.x=-pico.rotation.x*.68+.064*sin(q*4.3)
}
function pitState(p){
 let u=(t+p.s*.03)%4.5
 p.age=u;p.open=u>=1.7&&u<3.83
 let k=ease((u-1.15)/.55)*(1-ease((u-3.83)/.48))
 p.hole.scale.set(1.39*k,.012,1.39*k);p.teeth.scale.set(k,k,k)
 p.warning.color.setHex(p.open?0xed6429:u>1.04&&u<1.7&&sin(t*24)>0?0xfffbc9:0xe0992a)
}
function scenery(s){
 bootTrail.draw()
 levelOfDetail()
 sightline.value.set(a,h+.99,-s)
 clock.value=t
 if(later||ridge)updateRuins(s)
 relics.lightAt(s)
 if(practice)updateCampScenery(s)
 for(let p of patches)p.g.visible=p.start<s+(ridge?(lite?42:53):lite?30:42)&&p.end>s-(abs(yaw)>1?37:8)
 for(let o of [...traps,...vines,...check,...trunks,...planks,...tokens])o.g.visible=!o.got&&abs(o.s-s)<30
 // Hide a door as soon as the camera would look through its masonry.
 for(const door of doors)if((s-door.d)*cos(yaw)>.05&&abs(s-door.d)<8)door.g.visible=false
 for(let o of trunks)if((s-o.s)*cos(yaw)>.12&&abs(s-o.s)<6.9)o.g.visible=false
 for(let o of tokens)if(o.g.visible){
  o.ring.rotation.y=.99*sin(t*2.2+o.s);o.g.position.y=o.height+.085*sin(t*3+o.s)
  o.halo.quaternion.copy(camera.quaternion)
 }
 // Fade a passed checkpoint as it moves between the player and the lens.
 // The same rule works when looking back at the explorer.
 for(const f of check)if(f.g.visible){
  const active=f.s<=flags[checkpoint]
  if(active!==f.active){
   f.active=active
   f.cloth.material.color.setHex(active?0x15935e:0xdd3413)
  }
  f.flag.rotation.y=.18*sin(t*4+f.s)
  const side=camera.position.z+f.s
  const opacity=1-timed((s-f.s)*Math.sign(side),.078,.822)
  if(opacity===0){f.g.visible=false;continue}
  for(const paint of f.paints){
   if(paint.transparent!==(opacity<1)){
    paint.transparent=opacity<1;paint.depthWrite=opacity===1;paint.needsUpdate=true
   }
   paint.opacity=opacity
  }
 }
 for(let p of traps)pitState(p)
 for(let o of vines){
  const reaching=rig.approachRope?.rope===o?rig.approachRope:null
  const markerSize=o===held?0:reaching?1-reaching.reach:1
  o.marker.scale.setScalar(markerSize);o.marker.visible=markerSize>.01
  o.cord.visible=o===held||s<o.s+.3||cos(yaw)<0
  const free=.47*cos(1.55*t+o.s)
  if(o===held||reaching){
   const diff=ropeEnd().sub(o.g.position)
   if(reaching)diff.lerp(vec(0,-5.15*cos(free),-5.15*sin(free)),1-reaching.follow)
   o.cord.scale.y=diff.length()/5.15
   o.cord.quaternion.setFromUnitVectors(vec(0,-1,0),diff.normalize())
  }else{
   o.cord.rotation.set(free,0,0);o.cord.scale.y=1
  }
 }
 for(let o of animals){
  o.root.visible=abs(o.s-s)<30
  o.snout.rotation.z=.74*ease(.58+.72*sin(t*3+o.s))
 }
 for(let o of planks)o.g.position.y=altitude(o.s)-ease((o.age-.46)/.5)*2.5
 dust.position.set(trail(s)+sin(t*.4),sin(t*.7)*.19,-s)
 if(frost||eclipse){
  const pos=motes.attributes.position
  for(let i=0;i<pos.count;i++){
   const drift=t*(.73+.11*(i%7))
   pos.setY(i,(specks[3*i+1]+(frost?-drift:drift)%7+7)%7)
  }
  pos.needsUpdate=true
 }
 if(temple){let p=motes.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,(p.getY(i)+.01)%5);p.needsUpdate=true}
 prize.rotation.y=t*1.5;prize.position.y=1.46+.19*sin(t*3)
 if(!practice)sun.position.set(trail(s),0,-s-3).add(sunlight)
 else sun.position.set(trail(s)-11,17,-s-12)
 sun.target.position.set(trail(s),0,-s-3)
 bgPanel.quaternion.copy(camera.quaternion);bgPanel.position.copy(camera.position).add(vec(0,later?-4:8,-68).applyQuaternion(camera.quaternion))
 bgPanel.scale.x=max(190,camera.aspect*101)
 if(ridge)sunspire.scenery()
}
// The animated stones use the same trajectory for rendering and hit testing.
const swingAngle=d=>.82*sin(t*(temple?2.55:2.22)+d*.7)
const stoneTraps=pendulums.map(makePendulum)
// A cracked grate warms for a second before each burst. The crest is jumpable.
function ventState(d){
 const time=(t+d*.143)%3.55
 return {warning:time>1.1&&time<2.1,heat:ease((time-2.1)/.21)*(1-ease((time-3.18)/.31))}
}
const fireSheet=new T.ShaderMaterial({
 uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,
 vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec2 v;uniform float clock;
 float hash(vec2 x){return fract(sin(dot(x,vec2(12.75,57.1)))*4567.73);}
 float noise(vec2 st){
  vec2 f=fract(st),i=floor(st);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
 }
 void main(){
  vec2 p=vec2(v.x*23.+v.y*.72*sin(14.*v.y-clock*6.),v.y*2.-clock*4.7);
  float turbulence=noise(p)*.62+noise(p*2.9)*.28+noise(p*7.)*.1;
  float height=1.-v.y*1.18+.84*(turbulence-.5)-.17*abs(sin(38.*v.x));
  vec3 col=mix(vec3(1.,.035,.002),vec3(1.,.56,.02),smoothstep(.19,.66,height));
  col=mix(col,vec3(1.,.97,.68),smoothstep(.68,1.,height));
  float alpha=smoothstep(.04,.31,height)*smoothstep(.0,.042,min(v.x,1.-v.x));
  gl_FragColor=vec4(col,alpha);
  #include <colorspace_fragment>
 }`
})
// Ceremonial gates frame the run without crossing the playable lane.
// The fire bowls use the vent animation with a narrower, tapered plume.
if(causeway&&!later){
 const flame=new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`varying vec2 v;varying float phase;
   void main(){
    v=uv;
    vec4 world=modelMatrix*vec4(position,1.);
    phase=world.x*.49+world.z*.79;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`varying vec2 v;varying float phase;uniform float clock;
   float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   float turbulence(vec2 p){
    vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   void main(){
    float s=clock*2.86+phase;
    float sway=.09*v.y*sin(s*2.45-6.*v.y)+v.y*v.y*.128;
    vec2 p=vec2(v.x-sway-.5,v.y);
    vec2 flow=vec2(p.x*4.,p.y*2.-s);
    float curl=turbulence(flow+vec2(0.,sin(s)));
    float eddies=turbulence(2.4*flow+vec2(curl,s*.71));
    float detail=turbulence(5.6*flow+vec2(eddies,s*2.));
    float heat=.96-1.59*length(vec2(p.x*1.67,p.y*.9))+.65*(curl-.47)+.36*(eddies-.5)+.25*(detail-.5);
    float alpha=smoothstep(-.03,.19,heat)*smoothstep(0.,.11,min(v.x,1.-v.x))*(1.-smoothstep(.84,.99,v.y));
    vec3 c=mix(vec3(1.68,.043,.002),vec3(3.8,.79,.011),smoothstep(.03,.57,heat));
    c=mix(c,vec3(5.2,3.27,.78),smoothstep(.44,.94,heat));
    gl_FragColor=vec4(c,alpha);
    #include <colorspace_fragment>
   }`
 })
 const halo=radial(0xff8724,.19)
 halo.blending=T.AdditiveBlending
 const {bronze,relief}=relics
 for(const d of [5,...flags.slice(1).map(z=>z+4)]){
  if(d>finish-5||gaps.some(([l,u])=>d>l-2&&d<u+2)||rises.some(r=>abs(d-r)<2))continue
  const p=new T.Group(),x=trail(d),y=altitude(d),open=d===5
  for(const side of [-1,1]){
   const a=x+side*(open?3.61:3.89)
   mesh(p,rubble(d),stoneMat,a,y-1,-d,open?1.24:1.86,2.26,1.84)
   for(let j=0;j<(open?3:7);j++){
    const w=open?(j===1?.93:1.14):j===0||j===6?1.68:1.39
    mesh(p,rubble(j*d),stoneMat,a,y+(open?.225+j*.45:.32+j*.64),-d,w,open?.47:.68,open?w:1.38)
   }
   if(open){
    mesh(p,rubble(d+side),stoneMat,a,y+1.375,-d,1.29,.123,1.27)
    cube(p,bronze,a,y+.948,-d,1.12,.071,1.12)
    relics.symbol(p,a,y+.611,-d+.479,.286)
    relics.brazier(p,a,y+1.428,-d,flame,halo)
    continue
   }
   for(const h of [.62,3.89,4.42])cube(p,relief,a,y+h,-d,1.7,.073,1.48)
   for(let k=0;k<3;k++){
    cube(p,bronze,a+side*(k-1)*.36,y+2.25,-d+.7,.22,2.94,.12)
   }
   mesh(p,rubble(a),stoneMat,a,y+1.31,-d+.85,.89,.23,.91)
   relics.brazier(p,a,y+1.42,-d+1,flame,halo)
  }
  if(open){combine(p,d-1,d+1);continue}
  for(let j=-4;j<=4;j++){
   mesh(p,rubble(j+d),stoneMat,x+j*1.1,y+4.87,-d,1.13,.87,1.5)
   cube(p,greenMat,x+j*1.1,y+5.32,-d,1.11,.16,1.72)
  }
  cube(p,relief,x,y+4.54,-d+.76,9.73,.073,.08)
  for(let k=0;k<3;k++)cube(p,stoneMat,x,y+5.56+k*.33,-d,6.9-1.65*k,.35,1.36)
  mesh(p,masonry,bronze,x,y+5.09,-d+.86,1.22,1.22,.23).rotation.z=PI/4
  relics.symbol(p,x,y+5.09,-d+1.03,.59)
  combine(p,d-1,d+1)
 }
 relics.sparks()
}
const fireJets=vents.map(d=>{
 const g=group(scene,trail(d),altitude(d)+.045,-d)
 const bed=new T.MeshBasicMaterial({map:stoneMat.map})
 cube(g,bed,0,0,0,6.4,.06,.91)
 forge(g,p=>{
  for(let j=-8;j<=8;j++)cube(p,0x432d24,j*.39,.058,0,.119,.061,.91)
  for(const side of [-1,1]){
   cube(p,0x724324,0,.029,side*.463,6.26,.089,.088)
   for(let j=-6;j<=6;j++)mesh(p,gem,0xc89b63,j*.473,.085,side*.461,.037,.027,.037)
  }
 })
 const burst=group(g)
 for(let sign of [-1,1]){
  const fire=mesh(burst,flat,fireSheet,0,.82,sign*.19,6.5,1.7)
  fire.rotation.x=sign*.16;fire.rotation.y=sign===1?0:PI;fire.castShadow=false
 }
 const aura=mesh(burst,flat,radial(0xff6512,.89),0,.57,0,9,2.9);aura.material.blending=T.AdditiveBlending
 aura.castShadow=false
 return {d,g,bed,burst,aura}
})
// Streamers of spray at the falls and glowing crystal pillars at the temple.
const lanterns=[]
if(later){
 const tint=falls?0x38dcff:0xff6918,bloom=radial(tint,.21)
 const crystal=new T.MeshPhongMaterial({
  color:tint,specular:0xffffff,shininess:34,emissive:falls?0x057599:0xad2704,flatShading:true
 })
 crystal.onBeforeCompile=shader=>{
  shader.uniforms.land={value:panorama}
  shader.fragmentShader='uniform sampler2D land;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 E=normalize(vViewPosition);
   vec3 R=inverseTransformDirection(reflect(-E,normal),viewMatrix);
   vec3 glint=texture2D(land,R.xy*.43+.5).rgb;
   outgoingLight+=glint*.46+diffuseColor.rgb*(pow(1.-max(0.,dot(normal,E)),2.)*2.5+.13);
   #include <opaque_fragment>
  `)
 }
 bloom.blending=T.AdditiveBlending
 for(let d=4;d<finish+1;d+=9){
  if(gaps.some(([l,u])=>l<d&&u>d)||gates.some(([z])=>abs(z-d)<1.5))continue
  const p=new T.Group()
  for(let side of [-1,1]){
   const a=trail(d)+side*3.32,y=altitude(d)
   const holder=group(p,a,y,-d)
   for(let j=0;j<3;j++){
    const w=j===1?.61:.765
    mesh(holder,rubble(d+j),stoneMat,0,.155+.34*j,0,w,.365,w)
    cube(holder,j===1?relics.relief:relics.bronze,0,.292+.34*j,0,w*1.04,.062,w*1.04)
   }
   mesh(holder,disc3,relics.bronze,0,1.04,0,.23,.117,.23)
   mesh(holder,disc3,relics.relief,0,1.105,0,.27,.058,.27)
   for(let j=0;j<4;j++){
    const dir=j*PI/2
    mesh(holder,gem,relics.relief,.238*cos(dir),1.19,.238*sin(dir),.035,.165,.046)
   }
   const stone=mesh(scene,gem,crystal,a,y+1.55,-d,.287,.488,.292)
   stone.layers.enable(1)
   const glow=mesh(scene,flat,bloom,a,y+1.56,-d+.17,2.79,2.79);glow.castShadow=false
   lanterns.push({d,stone,glow})
  }
  combine(p,d-.5,d+.5)
 }
 waterfalls()
}
function updateRuins(distance){
 for(let {d,g,arm,shadow} of stoneTraps){
  g.visible=abs(d-distance)<29
  arm.visible=(d-distance)*cos(yaw)>-.46
  arm.rotation.z=swingAngle(d)
  shadow.position.x=3.84*sin(arm.rotation.z)
 }
 for(let {d,g,bed,burst,aura} of fireJets){
  g.visible=abs(d-distance)<27
  if(!g.visible)continue
  let {warning,heat}=ventState(d)
  bed.color.setHex(heat>.05?0xffc547:warning?sin(14*t)>0?0xff6400:0xffb02a:0x5a2a23).multiplyScalar(heat>.05||warning?12:3)
  // Clear the foreground only once the full-width grate is behind
  // the runner. The leading edge and ventState still drive collisions.
  const clearance=ease(((d-distance)*cos(yaw)+2.2)/1.65)
  burst.visible=heat*clearance>.01
  burst.scale.y=max(.01,heat*clearance)
  aura.material.opacity=.89*clearance

 }
 for(let {d,stone,glow} of lanterns){
  stone.visible=glow.visible=abs(d-distance)<24
  if(!stone.visible)continue
  stone.rotation.y=t*.59+d
  stone.position.y=altitude(d)+1.635+.064*sin(2.1*t+d)
  glow.quaternion.copy(camera.quaternion)
 }
}
// A few grains leave the boot together with a fading patch of kicked-up soil.
// One draw call, using the same contact events as the footstep audio.
const bootTrail=(()=>{
 const geometry=new T.BufferGeometry(),capacity=36,tracks=[]
 const points=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 const shapes=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',points);geometry.setAttribute('shape',shapes)
 const material=new T.ShaderMaterial({
  uniforms:{viewport:{value:1},tint:{value:new T.Color(falls?0x8fadc1:temple?0xd6753b:0xcda371)}},
  transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec3 shape;
   uniform float viewport;
   varying vec2 dust;
   void main(){
    vec4 center=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*center;
    gl_PointSize=clamp(viewport*projectionMatrix[1][1]*shape.x/max(.16,-center.z),1.,82.);
    dust=shape.yz;
   }`,
  fragmentShader:`
   uniform vec3 tint;
   varying vec2 dust;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    p.y*=mix(1.38,1.,dust.y);
    float fade=1.-smoothstep(dust.y*.23,.95,dot(p,p));
    gl_FragColor=vec4(tint*mix(1.,.33,dust.y),fade*fade*dust.x);
    #include <colorspace_fragment>
   }`})
 const field=new T.Points(geometry,material)
 field.frustumCulled=false;field.visible=false;scene.add(field)
 function add(foot,strength,heavy){
  if((!heavy&&strength<.34)||bridges.some(([l,u])=>s>=l&&s<=u))return
  const side=foot||.2,theta=rig.heading,reach=heavy?.09:.15
  const x=a-cos(theta)*.078*side+sin(theta)*reach
  const z=-s-sin(theta)*.078*side-cos(theta)*reach
  const y=groundLevel(x,-z)+.024
  if(abs(y-h)>.15)return
  for(let j=0;j<(heavy?12:6);j++){
   const stone=j>=(heavy?4:2),lateral=Math.random()-.5
   const carry=(.28+Math.random()*.69)*(heavy?1.43:1)
   const scale=heavy?1.29:.85
   tracks.push({x:x+lateral*.105,y,z,born:t,stone,
    dx:-sin(theta)*carry+lateral*.79,dz:cos(theta)*carry+lateral*.38,
    vy:stone?scale*(.62+Math.random()):.31+Math.random()*.16,
    opacity:strength*(stone?.73:.187),radius:scale*(stone?.013+.017*Math.random():.16+.09*Math.random())})
  }
  if(tracks.length>capacity)tracks.splice(0,tracks.length-capacity)
 }
 function draw(){
  let n=0
  for(let i=tracks.length-1;i>=0;i--){
   const v=tracks[i],age=t-v.born
   const life=v.stone?2*v.vy/9.81:.396
   if(age<0||age>life){tracks.splice(i,1);continue}
   const u=age/life,drift=age*(v.stone?1:.81-u*.27)
   points.setXYZ(n,v.x+drift*v.dx,v.y+age*(v.vy-(v.stone?4.905*age:.31*u)),v.z+drift*v.dz)
   shapes.setXYZ(n++,v.radius*(v.stone?1:.74+1.31*u),v.opacity*(1-u)*(1-u),v.stone?1:0)
  }
  field.visible=n>0
  if(!n)return
  material.uniforms.viewport.value=.5*renderer.domElement.height
  geometry.setDrawRange(0,n);points.needsUpdate=shapes.needsUpdate=true
 }
 return {add,draw,reset(){tracks.length=0;field.visible=false}}
})()
