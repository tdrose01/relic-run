'use strict'
// Metric joint pivots. The skin is shared by the face, clothes, hat and pack.
// Pose targets are solved in character space so IK constraints stay independent
// of the camera, level origin and browser frame rate.
const turn = group(scene), bones={}, pivots={}, suits={}, eyeClose={value:0},gaze={value:new T.Vector2()}
const edgeLight={value:new T.Color(typeof falls!=='undefined'&&falls?0x75d6ff:frost?0xa4dcff:temple||eclipse?0xff9a43:0xffdeae)},emberHeat={value:0}
const avatarReady = (async ()=>{
 const dir='expedition/'
 const fetchPart=async (name,format)=>{
  const r=await fetch(dir+name)
  if(!r.ok)throw new Error('Unable to load '+name)
  return r[format]()
 }
 const loader=new T.TextureLoader()
 const names=['suit','face','brim','pack']
 const [buffer,...maps]=await Promise.all([fetchPart('ranger.bin','arrayBuffer'),...names.map(name=>loader.loadAsync(dir+name+'.webp'))])
 let offset=0
 function read(Type,len){
  const a=new Type(buffer,offset,len)
  offset+=Type.BYTES_PER_ELEMENT*len
  return a
 }
 const meta=JSON.parse(new TextDecoder().decode(read(Uint8Array,read(Uint32Array,1)[0])))
 for(const [id,pivot] of Object.entries(meta.pivots)){
  const bone=bones[id]=new T.Bone()
  bone.name=id
  bone.position.copy(pivots[id]=vec(...pivot))
  turn.add(bone)
 }
 turn.updateMatrixWorld(true)
 const skeleton=new T.Skeleton(Object.values(bones))
 for(const [name,n,count] of meta.chunks){
  const geometry=new T.BufferGeometry()
  const attr=(key,Type,width,normalize)=>geometry.setAttribute(key,new T.BufferAttribute(read(Type,n*width),width,normalize))
  attr('position',Float32Array,3)
  attr('charts',Uint16Array,4,true)
  attr('finish',Uint8Array,4,true)
  attr('skinIndex',Uint8Array,4)
  attr('skinWeight',Uint8Array,4,true)
  geometry.setIndex(new T.BufferAttribute(read(Uint16Array,count),1))
  offset=(offset+3)&~3
  geometry.computeVertexNormals()
  const map=maps[names.indexOf(name)]
  map.flipY=false
  map.anisotropy=lite?1:Math.min(renderer.capabilities.getMaxAnisotropy(),8)
  map.colorSpace=T.SRGBColorSpace
  const m=new T.MeshPhongMaterial({map,shininess:24,specular:0x302c29,side:T.DoubleSide})
  m.customProgramCacheKey=()=>'explorer-'+name
  m.onBeforeCompile=shader=>{
   shader.uniforms.eyeClose=eyeClose
   shader.uniforms.gaze=gaze
   Object.assign(shader.uniforms,{edgeLight,emberHeat,sunlight:{value:sunlight}})
   // Dual projection in the bind pose. Colour, occlusion and highlights
   // follow the mesh through every pose, including elbows, fingers and soles.
   shader.vertexShader='attribute vec4 charts;attribute vec4 finish;varying vec4 vCharts,vFinish;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vCharts=charts;vFinish=finish;`)
   shader.fragmentShader='varying vec4 vCharts,vFinish;uniform float eyeClose; uniform vec2 gaze; uniform vec3 edgeLight,sunlight; uniform float emberHeat;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
    vec2 portraitUV=vCharts.xy;
    ${name==='face'? `
    vec2 eye=(vec2(abs(portraitUV.x-.2616),portraitUV.y)-vec2(.0591,.2094))*vec2(38.,78.);
    float iris=(1.-smoothstep(.37,1.,length(eye)))*vFinish.a*(1.-eyeClose);
    portraitUV+=iris*gaze;
    ` : ''}
    vec3 albedoA=texture2D(map,portraitUV).rgb;
    vec3 albedoB=texture2D(map,vCharts.zw).rgb;
    ${name==='face'?'albedoA=mix(albedoA,texture2D(map,vCharts.xy+vec2(.499,.512)).rgb,eyeClose*vFinish.a);':''}
    diffuseColor.rgb*=mix(albedoA,albedoB,vFinish.x)*vFinish.y*2.0;
   `).replace('#include <specularmap_fragment>',`
    float specularStrength=.075+vFinish.z;`)
   if(!practice){
    // Diffuse bounce off the waterfall and a warm grazing light near a vent.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
     float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.4);
     vec3 toLight=mat3(viewMatrix)*normalize(sunlight);
     float broad=clamp(.53+.8*dot(normal,toLight),0.,1.);
     outgoingLight+=edgeLight*rim*(.051+.52*broad+.11*emberHeat);
     outgoingLight+=diffuseColor.rgb*(${falls?'vec3(.145,.204,.25)':'vec3(.117,.128,.151)'});
     outgoingLight+=edgeLight*(diffuseColor.rgb*.36+.016)*emberHeat;
     #include <opaque_fragment>`)
   }
  }
  const skin=suits[name]=new T.SkinnedMesh(geometry,m)
  skin.castShadow=skin.receiveShadow=true
  skin.frustumCulled=false
  skin.bind(skeleton,new T.Matrix4())
  turn.add(skin)
 }
 // Alternate index buffers share the original normals, UVs and skin weights.
 // The close-up and running views never need duplicate character textures.
 for(const [name,size] of Object.entries(meta.reduced||{})){
  const geometry=suits[name].geometry
  geometry.userData.near=geometry.index
  geometry.userData.far=new T.BufferAttribute(read(Uint16Array,size),1)
 }
 return skeleton
})()
function levelOfDetail(){
 const distance=camera.position.distanceTo(turn.position)
 const pixels=renderer.domElement.height*camera.projectionMatrix.elements[5]*.92/max(.1,distance)
 const far=pixels<(turn.userData.reduced?321:283)
 if(far===turn.userData.reduced)return
 turn.userData.reduced=far
 for(const skin of Object.values(suits)){
  const g=skin.geometry
  if(g.userData.near)g.setIndex(far?g.userData.far:g.userData.near)
 }
}

// A short bias-cut tail lies over the bedroll. Its loose section uses damped
// Verlet integration in world space, then projects each link to a fixed length.
function scarfTail(){
 const rows=25,columns=7,seam=10,segment=.0207,step=1/100
 const geo=new T.BufferGeometry(),pos=new T.BufferAttribute(new Float32Array(rows*columns*3),3)
 const uv=[],color=[],idx=[],line=[],loose=[]
 for(let i=0;i<rows;i++){
  line.push(vec())
  if(i>=seam)loose.push({p:vec(),old:vec(),tmp:vec()})
  for(let j=0;j<columns;j++){
   const u=j/(columns-1),v=i/(rows-1),f=i*columns+j
   uv.push(.57+.25*u+.025*sin(7*v),.535+.431*v)
   const c=(j===0||j===columns-1)?.72:1.08
   color.push(c,c,c)
   if(j&&i)idx.push(f-columns-1,f-columns,f,f,f-1,f-columns-1)
  }
 }
 geo.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(color,3))
 geo.setIndex(idx)
 const fabric=new T.Mesh(geo,new T.MeshPhongMaterial({map:suits.brim.material.map,side:T.DoubleSide,
  vertexColors:true,shininess:17,specular:0x14100e}))
 fabric.castShadow=fabric.receiveShadow=true;fabric.frustumCulled=false;turn.add(fabric)
 const delta=vec(),temp=vec(),lastStart=vec(),joint=vec(),wind=vec()
 let lastTime=-1,carry=0
 return function animateCloth(){
  const neck=bones.neck,load=bones.pack
  const anchor=offset(neck,-.048,.043,-.054)
  const packQ=load.quaternion,worldQ=turn.quaternion.clone().multiply(packQ)
  const inverse=worldQ.clone().invert(),local=turn.quaternion.clone().invert()
  const tilt=load.scale.z
  const back=load.position.clone().applyQuaternion(turn.quaternion).add(turn.position)
  const flutter=rig.wind
  const shape=offset(load,-.109,.113+.072*flutter,-.201*tilt)
  const tangentA=offset(load,-.079,.173,-.064*tilt)
  const tangentB=offset(load,-.114,.207-.016*flutter,-(.199-.044*flutter)*tilt)
  for(let i=0;i<=seam;i++){
   const u=i/seam,v=1-u
   line[i].copy(anchor).multiplyScalar(v*v*v).addScaledVector(tangentA,3*u*v*v)
    .addScaledVector(tangentB,3*u*u*v).addScaledVector(shape,u*u*u)
  }
  const start=shape.clone().applyQuaternion(turn.quaternion).add(turn.position)
  const dt=rig.age-lastTime
  if(lastTime<0||dt<0||dt>.19||lastStart.distanceToSquared(start)>1){
   for(let [i,v] of loose.entries()){
    v.p.set(-.001*i,-segment*i,-.004*i).applyQuaternion(worldQ).add(start);v.old.copy(v.p)
   }
   carry=0;lastStart.copy(start)
  }
  carry+=clamp(dt,0,.11)
  const n=F(carry/step)
  carry-=n*step
  for(let l=1;l<=n;l++){
   joint.lerpVectors(lastStart,start,l/n)
   const tm=rig.age-(n-l)*step
   const first=loose[0]
   first.p.copy(joint)
   for(let i=1;i<loose.length;i++){
    const v=loose[i],u=i/(loose.length-1)
    wind.set(-.51+(2+4*flutter)*sin(tm*7.2-u*4),-9.8+(1.2+6*flutter)*sin(tm*14-u*5.5),-1.2)
    delta.subVectors(v.p,v.old).multiplyScalar(.948)
    v.old.copy(v.p)
    v.p.add(delta).addScaledVector(wind,step*step)
   }
   const compact=1-tilt
   for(let pass=0;pass<6;pass++){
    for(let i=1;i<loose.length;i++){
     const a=loose[i-1].p,b=loose[i].p
     delta.subVectors(b,a)
     delta.multiplyScalar(1-segment/max(.0001,delta.length()))
     if(i>1)a.addScaledVector(delta,.48)
     b.addScaledVector(delta,i===1?-1:-.52)
     // Keep the cloth on the outside of the pack, including during a roll.
     temp.subVectors(b,back).applyQuaternion(inverse)
     temp.z=min(temp.z,-tilt*(.203+.013*min(1,i/6)))
     if(compact>.03){
      temp.lerp(delta.set(-.109,-segment*i+.113+.072*flutter,-.211*tilt),compact*.71)
     }
     b.copy(temp.applyQuaternion(worldQ).add(back))
    }
   }
  }
  if(n)lastStart.copy(start)
  lastTime=rig.age
  for(let i=1;i<loose.length;i++){
   const p=line[i+seam]
   p.subVectors(loose[i].p,turn.position).applyQuaternion(local)
   // Account for the fraction of a step left between display frames.
   p.addScaledVector(delta.subVectors(start,lastStart).applyQuaternion(local),1-i/loose.length)
  }
  for(let n=0;n<3;n++)for(let i=seam-2;i<rows-1;i++){
   temp.lerpVectors(line[i-1],line[i+1],.5)
   line[i].lerp(temp,.57)
  }
  for(let i=0;i<rows;i++){
   const f=i/(rows-1),u=max(0,(i-seam)/(rows-1-seam))
   const width=(.032+.01*sin(f*2.76))*(1-.13*u)
   const twist=.33*sin(PI*f)+(.27+.46*flutter)*sin(5*rig.age-7*f)*u
   for(let j=0;j<columns;j++){
    const x=2*j/(columns-1)-1
    const ridge=cos(x*5+f*7)*.0045+.003*(1-x*x)
    const lip=timed(f,.87,1)*(.017*x+.01*abs(x))
    const v=temp.set(x*width*cos(twist),ridge*(1-u)+lip,x*width*sin(twist)-ridge*u)
    v.applyQuaternion(packQ).add(line[i])
    pos.setXYZ(i*columns+j,v.x,v.y,v.z)
   }
  }
  pos.needsUpdate=true;geo.computeVertexNormals()
 }
}
