'use strict'
// Decorative stonework is batched with the walls of each stretch. The
// player, collision boundaries and timing of the traps stay independent.
function makeRelics(){
 const bronze=new T.MeshPhongMaterial({
  color:0x975b33,specular:0xd68f56,shininess:29,bumpMap:stoneMat.map,bumpScale:.086
 })
 const relief=new T.MeshPhongMaterial({
  color:frost?0x9cbcf3:0xf3b666,specular:0xffdaa3,shininess:47,
  bumpMap:stoneMat.map,bumpScale:.068,emissive:frost?0x081931:0x2d1003
 })
 const enamel=new T.MeshStandardMaterial({color:temple||eclipse?0x60261a:0x17453e,roughness:.46,normalMap:stoneMat.normalMap})
 const band=new T.TorusGeometry(1,.071,6,28),disc=new T.CylinderGeometry(1,1,1,20)
 const basin=new T.LatheGeometry([[0,0],[.15,0],[.18,.044],[.17,.073],[.25,.091],[.42,.24],[.42,.27],[.47,.295],[.466,.324],[.41,.321],[.33,.225],[0,.175]].map(v=>new T.Vector2(...v)),24)
 const glaze=new T.MeshBasicMaterial({color:falls?0x55dfff:temple?0xff651c:0xffb945})
 const torchSites=[]
 function symbol(p,x,y,z,r){
  const medallion=group(p,x,y,z)
  medallion.scale.setScalar(r)
  mesh(medallion,disc,bronze,0,0,0,1,.15,1).rotation.x=PI/2
  mesh(medallion,disc,enamel,0,0,.07,.81,.108,.81).rotation.x=PI/2
  mesh(medallion,band,relief,0,0,.077,.96,.96,.86)
  mesh(medallion,band,relief,0,0,.177,.484,.484,.93)
  for(let j=0;j<12;j++){
   const angle=j*PI/6
   mesh(medallion,gem,relief,.707*cos(angle),.707*sin(angle),.118,.16,j%3?.053:.097,.08).rotation.z=angle
  }
  mesh(medallion,gem,glaze,0,0,.165,.202,.383,.21)
 }
 function header(p,x,h,d,exit){
  const rand=landscapeSeed(d)
  for(const side of [-1,1]){
   // Corbels span the small gap between the posts and the lintel.
   const a=x+side*3.54
   for(let i=0;i<3;i++){
    const w=1.42+i*.16
    mesh(p,rubble(i+d),stoneMat,a-side*.1*i,h+3.38+.14*i,-d,w,.162,w)
   }
   cube(p,bronze,a-side*.12,h+3.57,-d,1.77,.056,1.72)
   for(let i=0;i<4;i++){
    const r=.82-.079*i
    mesh(p,rubble(d-i),stoneMat,a-side*.28*i,h+3.63+.086*i,-d,r,.26,r*1.6)
   }
  }
  for(let j=-4;j<=4;j++){
   const w=j%2===0?1.02:1.
   mesh(p,rubble(d+j),stoneMat,x+j*.994,h+4.15,-d,w,.88,1.44).rotation.z=rand(-.041,.041)
   mesh(p,rubble(j-d),stoneMat,x+j*.994,h+4.65,-d,w,.21,1.68)
   if(!j)continue
   const face=group(p,x+j*.994,h+4.127,-d+.716)
   cube(face,bronze,0,0,0,.72,.45,.062)
   cube(face,enamel,0,0,.043,.595,.36,.068)
   for(let k=-1;k<=1;k++){
    cube(face,relief,k*.183,0,.089,.116,.116,.046).rotation.z=.7854
   }
  }
  cube(p,bronze,x,h+3.788,-d+.716,8.91,.126,.16)
  for(let j=-11;j<=11;j++)cube(p,relief,x+.376*j,h+3.81,-d+.815,.199,.081,.05)
  const crest=exit?4:2
  for(let k=0;k<crest;k++){
   for(let i=k-3;i<=3-k;i++)mesh(p,rubble(d+i),stoneMat,x+i,h+4.87+k*.31,-d,1.02,.329,1.23)
  }
  mesh(p,rubble(d),stoneMat,x,h+4.37,-d+.763,1.22,1.22,.312).rotation.z=.7854
  symbol(p,x,h+4.37,-d+.96,.589)
  if(temple)return
  for(let j=0;j<9;j++){
   const side=j%2===0?1:-1,a=x+side*rand(2.21,4.36)
   foliage(p,0,a,h+4.65,d,rand(1.04,1.94),rand(.59,1.29),rand(-.45,.45),.83)
   const v=rand(.26,1.17),b=rand(-.21,.21)
   const branch=rod(p,greenMat,[a,h+4.75,-d+.89],[a+b,h+4.75-v,-d+.93],.022)
   branch.rotation.y+=rand(-.16,.16)
   for(let i=0;i<6;i++){
    const u=i/6
    mesh(p,gem,greenMat,a+b*u+.056*(i%2?1:-1),h+4.72-v*u,-d+.933,.069,.118,.043).rotation.z=i%2?-.69:.69
   }
  }
 }
 function brazier(p,x,y,z,flame,halo){
  const bowl=group(p,x,y,z)
  mesh(bowl,basin,bronze)
  for(const [width,h] of [[.177,.064],[.278,.124],[.445,.269],[.477,.316]]){
   mesh(bowl,band,relief,0,h,0,width,width,width).rotation.x=PI/2
  }
  for(let k=0;k<10;k++){
   const angle=k*PI/5
   const tooth=mesh(bowl,gem,k%2?bronze:relief,.415*cos(angle),.284,.415*sin(angle),.055,.15,.067)
   tooth.rotation.y=-angle
   tooth.rotateZ(-.39)
  }
  mesh(bowl,disc,glaze,0,.303,0,.39,.042,.39)
  for(const theta of [-.67,.63,1.58]){
   const sheet=mesh(bowl,flat,flame,0,.992,0,1.03,1.39)
   sheet.rotation.y=theta
  }
  mesh(bowl,flat,halo,0,.664,.26,2.32,2.32)
  torchSites.push(vec(x,y+.54,z))
 }
 // Sparks are evaluated on the GPU and drift with the same wind as the
 // foliage. All bowls on the island share a single point buffer.
 function sparks(){
  if(!torchSites.length)return
  const geometry=new T.BufferGeometry(),points=[],life=[]
  const rand=landscapeSeed(finish)
  for(const pos of torchSites)for(let i=0;i<17;i++){
   points.push(pos.x+rand(-.22,.22),pos.y,pos.z+rand(-.19,.19))
   life.push(rand(),rand(.46,.83),rand(.7,1.36))
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geometry.setAttribute('life',new T.Float32BufferAttribute(life,3))
  const material=new T.ShaderMaterial({
   uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`attribute vec3 life;uniform float clock;varying float ember;
    void main(){
     float t=fract(life.x+clock*life.y);
     vec3 pt=position+vec3((.24+.21*sin(clock*2.+life.x*62.))*t,1.52*t*life.z,.13*cos(t*6.+position.x));
     vec4 cam=modelViewMatrix*vec4(pt,1.);
     gl_Position=projectionMatrix*cam;
     gl_PointSize=clamp(21.*life.z/max(-cam.z,.01),1.,5.);
     ember=(1.-smoothstep(.36,1.,t))*smoothstep(0.,.16,t)*(1.-smoothstep(11.,25.,-cam.z));
    }`,
   fragmentShader:`varying float ember;
    void main(){
     float energy=ember*(1.-smoothstep(.06,.5,distance(gl_PointCoord,vec2(.5))));
     gl_FragColor=vec4(2.,.6,.1,energy);
     #include <colorspace_fragment>
    }`
  })
  scene.add(new T.Points(geometry,material))
 }
 const lights=[]
 if(causeway){
  for(let i=0;i<2;i++){
   const torch=new T.PointLight(falls?0x49baff:0xff782a,0,5.55,2)
   lights.push(torch);scene.add(torch);torch.layers.enable(1)
  }
 }
 function lightAt(d){
  if(!lights.length)return
  let closest=Infinity,source=null,power=0
  for(let i=0;i<torchSites.length;i+=2){
   const dist=abs(-torchSites[i].z-d)
   if(dist<closest){closest=dist;source=i;power=1.82+.27*sin(t*11.61)+.21*sin(23.17*t)}
  }
  for(let i=0;i<lanterns.length;i+=2){
   const dist=abs(lanterns[i].d-d)
   if(dist<closest){closest=dist;source=lanterns[i].d;power=1.77+.31*sin(t*3.71)}
  }
  for(let i=0;i<2;i++){
   const lamp=lights[i]
   lamp.intensity=power*(1.-ease((closest-(later?1.66:6))/(later?2.84:6)))
   if(source===null)continue
   if(later)lamp.position.set(trail(source)+(i===0?-2.77:2.77),altitude(source)+1.58,-source+.15)
   else lamp.position.copy(torchSites[source+i])
  }
 }
 return {bronze,relief,symbol,header,brazier,lightAt,sparks}
}

// Bake the small fittings of each moving trap together, preserving the
// vertex colors and letting the metal catch highlights as it moves.
const forged=new T.MeshPhongMaterial({vertexColors:true,shininess:39,specular:0x988267})
function forge(parent,shape){
 const fittings=sculpt(parent,shape)
 fittings.material=forged
 return fittings
}
function makePit([s,d]){
 const g=group(scene,trail(s)+d,altitude(s)+.046,-s)
 // Project the view ray onto the inner cylindrical wall. This gives
 // depth as the camera crosses the pit without cutting the road mesh.
 const shaft=new T.ShaderMaterial({
  uniforms:{stone:{value:stoneMat.map}},
  vertexShader:`varying vec3 direction;varying vec2 disk;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    direction=w.xyz-cameraPosition;disk=position.xz;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`uniform sampler2D stone;varying vec3 direction;varying vec2 disk;
   void main(){
    vec3 ray=normalize(direction);
    float a=max(.001,dot(ray.xz,ray.xz)),b=dot(disk,ray.xz);
    float t=(sqrt(max(.0,b*b+a*(1.-dot(disk,disk))))-b)/a;
    vec2 edge=disk+t*ray.xz;
    float height=max(.0,-t*ray.y);
    vec2 st=vec2(atan(edge.x,edge.y)*.955,height*1.47);
    float joint=smoothstep(.0,.077,min(fract(st.y*3.),1.-fract(st.y*3.)));
    vec3 wall=texture2D(stone,st).rgb;
    vec3 shade=wall*vec3(.82,.57,.32)*exp(-3.8*height)*(.32+.68*joint);
    gl_FragColor=vec4(shade+vec3(.004,.002,.001),1.);
    #include <colorspace_fragment>
   }`
 })
 const hole=mesh(g,disc3,shaft,0,0,0,1.39,.012,1.39)
 hole.castShadow=false
 const warning=new T.MeshBasicMaterial({color:0xffc04a})
 const edge=mesh(g,new T.TorusGeometry(1.39,.029,6,56),warning)
 edge.rotation.x=PI/2;edge.castShadow=false
 forge(g,p=>{
  for(const radius of [1.31,1.47])mesh(p,new T.TorusGeometry(radius,.061,6,48),0x895536,0,-.021,0).rotation.x=PI/2
  for(let i=0;i<28;i++){
   const a=i*PI/14
   mesh(p,gem,0xffbd61,1.469*cos(a),.037,1.469*sin(a),.046,.03,.046)
  }
 })
 const teeth=group(g),rand=landscapeSeed(s)
 forge(teeth,p=>{
  for(let j=0;j<19;j++){
   const a=j*tau/19,x=1.09*cos(a),z=1.09*sin(a)
   const height=rand(.24,.46)
   mesh(p,pipe,0x49331f,x,.034,z,.129,.069,.129)
   mesh(p,pipe,0xbd8246,x,.071,z,.102,.043,.102)
   const point=mesh(p,cone,0xdbc4a1,x,height*.5+.064,z,.093,height,.093)
   point.rotation.z=rand(-.17,.17)
  }
 })
 return {g,hole,teeth,warning,s,open:false,age:0}
}
function makePendulum(d){
 const g=group(scene,trail(d),altitude(d),-d),arm=group(g,0,5.55,0)
 const band=new T.MeshBasicMaterial({color:ridge?0x71ffeb:falls?0x63edff:0xffba46})
 const stone=new T.Group(),arch=group(stone,trail(d),altitude(d),-d)
 for(let side of [-1,1]){
  const x=side*3.58
  for(let row=0;row<8;row++){
   const w=row===0||row>=6?1.08:.81
   mesh(arch,rubble(d+row),stoneMat,x,.344+row*.691,0,w,.72,w*1.07)
  }
  for(let y of [.74,4.49,5.18]){
   cube(arch,relics.bronze,x,y,0,1.184,.171,1.262)
   cube(arch,band,x,y,0,1.195,.031,1.275)
  }
  relics.symbol(arch,x,4.836,.593,.276)
  for(let j=-1;j<=1;j++)mesh(arch,pipe,relics.bronze,x+j*.21,2.58,.437,.034,3.62,.034)
 }
 for(let row=-4;row<=4;row++){
  mesh(arch,rubble(row+d),stoneMat,row*.954,5.852,0,.99,.78,1.24)
  mesh(arch,rubble(row-d),stoneMat,row*.954,6.31,0,1,.18,1.441)
 }
 cube(arch,relics.relief,0,5.68,.63,8.45,.067,.079)
 relics.symbol(arch,0,5.78,.71,.512)
 combine(stone,d-1,d+1)
 const link=new T.TorusGeometry(.095,.027,6,11)
 forge(arm,p=>{
  for(let j=0;j<18;j++){
   const loop=mesh(p,link,j%3?0x925831:0xcc9b57,0,-.178*j,0,.77,1.32,1)
   loop.rotation.y=j%2?.31:1.65
  }
  mesh(p,pipe,0xb88644,0,-3.162,0,.144,.255,.144)
  for(let side of [-1,1]){
   const plate=mesh(p,disc3,0xae7336,0,-3.84,.637*side,.294,.084,.294)
   plate.rotation.x=PI/2
   mesh(p,new T.TorusGeometry(.32,.039,6,28),0xe5bc73,0,-3.84,.613*side)
   for(let i=0;i<8;i++){
    const a=i*PI/4
    mesh(p,gem,0xe1bd75,.444*cos(a),-3.84+.444*sin(a),.486*side,.046,.046,.046)
   }
  }
 })
 mesh(arm,new T.DodecahedronGeometry(.67,2),stoneMat,0,-3.84,0)
 mesh(arm,new T.TorusGeometry(.653,.04,7,36),band,0,-3.84,0)
 for(let j of [-1,1])mesh(arm,gem,band,0,-3.84,j*.689,.13,.24,.071)
 const shadow=mesh(g,flat,radial(0x000000,.72),0,.054,0,2,1.3)
 shadow.rotation.x=-PI/2;shadow.castShadow=false
 return {d,g,arm,shadow}
}
