'use strict'
// Look into the sun over the water. Low cliffs and distant forest stay
// below the horizon, with light and cloud cover fixed in world space.
function islandSky(){
 if(!causeway||later)return new T.MeshBasicMaterial({map:panorama,fog:false})
 return new T.ShaderMaterial({
  uniforms:{land:{value:panorama},sunDir:{value:sunlight},clouds:{value:stoneMat.map},clock},
  vertexShader:`
   varying vec3 direction;
   void main(){
    vec4 world=modelMatrix*vec4(position,1.);
    direction=world.xyz-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*world;
   }`,
  fragmentShader:`
   uniform sampler2D land,clouds;
   uniform float clock;
   uniform vec3 sunDir;
   varying vec3 direction;
   void main(){
    vec3 ray=normalize(direction);
    float y=max(0.,ray.y);
    float d=length(normalize(sunDir)-ray);
    vec2 layer=ray.xz/max(.15,y+.09)*.115+vec2(.001*clock,0.);
    float cloud=texture2D(clouds,layer).g*.69+texture2D(clouds,layer*2.65).g*.31;
    vec3 horizon=${creek?'vec3(.76,.45,.245)':'vec3(.41,.48,.5)'};
    vec3 sky=mix(horizon,${creek?'vec3(.055,.11,.19)':'vec3(.045,.13,.228)'},1.-exp(-4.75*y));
    sky+=vec3(.19,.17,.15)*smoothstep(.085,.29,cloud)*smoothstep(.0,.31,y);
    vec2 uv=vec2(.5+.48*ray.x,.23+ray.y*1.37);
    vec3 treeLine=texture2D(land,uv).rgb;
    float ridge=.047+.029*sin(24.*ray.x)+.009*cos(52.*ray.x)+.07*cloud;
    sky=mix(mix(treeLine*.78,vec3(.36,.395,.4),.43),sky,smoothstep(ridge-.105,ridge+.065,ray.y));
    sky+=vec3(1.,.774,.585)*(.33*exp(-5.84*d)+.83*exp(-24.*d));
    sky+=vec3(6.,4.81,4.1)*(1.-smoothstep(.018,.026,d));
    gl_FragColor=vec4(sky,1.);
    #include <colorspace_fragment>
   }`
 })
}
// A separate random sequence for scenery keeps the run identical at all
// quality levels, including the appearance and timing of gameplay cues.
function landscapeSeed(n){
 let state=(Math.round(n*1117)^0x91ec9137)>>>0
 return (lo=0,hi=1)=>{
  state=(Math.imul(state,1664525)+1013904223)>>>0
  return mix(lo,hi,state/4294967296)
 }
}
// Faces that share a corner receive the same chips, so each block
// remains closed. The small bevels catch backlight along the walls.
const fragments=Array.from({length:11},(_,i)=>{
 const geo=new T.BoxGeometry(1,1,1,3,3,3)
 const {position:p}=geo.attributes
 const rand=landscapeSeed(943+i),corners=[]
 for(let k=0;k<8;k++)corners.push(rand(.02,.083)+(k===i%8?.067:0))
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j)
  const count=+(abs(x)>.4)+ +(abs(y)>.4)+ +(abs(z)>.4)
  const corner=+(x>0)+2*(y>0)+4*(z>0)
  const chip=corners[corner]*(count===3?1:count===2?.53:0)
  const cut=v=>Math.sign(v)*(abs(v)>.4?.5-chip:.366+.042*sin(42*v+corner+i))
  p.setXYZ(j,cut(x),cut(y),cut(z))
 }
 geo.computeVertexNormals()
 return geo
})
function rubble(i){
 return fragments[Math.abs(Math.round(i*65537))%fragments.length]
}

function formation(p,material,positions,indices,uv,colors){
 const geo=new T.BufferGeometry()
 for(const [key,data] of [['position',positions],['uv',uv],['color',colors]]){
  if(data)geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3))
 }
 geo.setIndex(indices)
 geo.computeVertexNormals()
 return mesh(p,geo,material)
}
// Basalt outcrops emerge from the shallows and support the high islands.
// Carry the large fractures between strata. Smaller broken ledges vary
// from band to band. Close the seam using the first vertex of each band.
function crag(p,x,d,top,r,depth,flatten=1){
 if(coral)reef.add(x,d,top,r,depth,flatten)
 const rand=landscapeSeed(x+d*8.12+top)
 const vertices=[],color=[],uv=[],index=[]
 const n=r>2?21:13,strata=[0,.04,.12,.19,.22,.39,.42,.51,.62,.83,1]
 const veins=Array.from({length:n},()=>rand(.77,1.25))
 const salt=rand(0,tau),slant=rand(-.38,.38)
 const tint=new T.Color(frost?0x7ba0d3:eclipse?0x6a5268:temple?0x886460:falls?0x7b9bb8:coral?0xfce0ae:0xe6ccb4)
 const grass=new T.Color(frost?0xe2faff:eclipse||temple?0x8a5d48:falls?0x479595:0x93b45a)
 for(let row=0;row<strata.length;row++){
  const f=strata[row],step=[.45,.68,.71,.76,.84,.88,.94,.91,1,1.08,1.02][row]
  const level=top-depth*f
  const first=vertices.length/3
  let u=0
  for(let i=0;i<=n;i++){
   const j=vertices.length/3
   if(i===n){
    vertices.push(...vertices.slice(3*first,3*first+3))
    color.push(...color.slice(3*first,3*first+3))
   }else{
    const angle=tau*i/n+salt+.17*f
    const rim=r*step*veins[i]*rand(.938,1.04)
    const saddle=cos(angle*2.4+salt)*.095+rand(-.052,.052)
    const y=level+r*saddle*(row===0?.77:1.)
    vertices.push(x+rim*cos(angle)+r*f*slant,y,-d+rim*sin(angle)*flatten)
    const moss=(row<3?rand(.22,.87):rand(.0,.22))*(frost||!eclipse?1:.48)
    const c=tint.clone().lerp(grass,moss)
    const shade=(.66+.48*(veins[i]-.72))*rand(.72,1.11)*(row===3||row===5?.67:1)
    color.push(c.r*shade,c.g*shade,c.b*shade)
   }
   if(i>0)u+=hypot(vertices[j*3]-vertices[j*3-3],vertices[j*3+2]-vertices[j*3-1])*.21
   uv.push(u,vertices[j*3+1]*.21)
   if(row&&i)index.push(j-n-2,j-n-1,j,j-n-2,j,j-1)
  }
 }
 const center=vertices.length/3
 vertices.push(x,top+.09*r,-d)
 color.push(grass.r,grass.g,grass.b)
 uv.push(.53,top*.21+.42)
 for(let i=0;i<n;i++)index.push(center,i+1,i)
 formation(p,surfaces.cliff,vertices,index,uv,color)
}

function palmMaterial(){
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.uniforms.weather=clock
  shader.uniforms.sunRay={value:sunlight}
  shader.vertexShader='uniform float weather;uniform vec3 sunRay;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float sway=sin(1.6*weather+position.z*.62)+.42*sin(3.6*weather+position.x*1.39);
    transformed+=uv.y*uv.y*vec3(.096,.061,.032)*sway;
    float through=pow(clamp(dot(normalize(position-cameraPosition),normalize(sunRay)),0.,1.),4.);
    vColor*=mix(vec3(.86,1.,.93),vec3(2.95,2.4,1.12),through);
   `)
 }
 return material
}
// Ringed, leaning trunks. Each frond has its own midrib with two rows of
// individually tapered leaflets. A single mesh holds the entire crown.
function palm(p,x,y,d,h,lean){
 const rand=landscapeSeed(d*1.74+x)
 const tilt=rand(-.9,.9),r=.083+.014*h
 const trunk=[],st=[],tri=[],layers=Math.ceil(h*4.2)
 const stem=(u)=>vec(x+lean*u*(1.95-.95*u),y+h*u,-d+tilt*u*u)
 for(let i=0;i<=layers;i++){
  const u=i/layers,A=stem(u),width=r*(1.12-.53*u+.66*ease(1.-u*6))*(i%2?.945:1)
  for(let k=0;k<=7;k++){
   const a=k*tau/7,j=trunk.length/3
   trunk.push(A.x+cos(a)*width,A.y,A.z+sin(a)*width)
   st.push(k/7,u*h*.59)
   if(k&&i)tri.push(j-9,j-1,j,j-9,j,j-8)
  }
 }
 formation(p,barkMat,trunk,tri,st)
 const origin=stem(1),points=[],indices=[],uv=[],colors=[]
 const scale=clamp(h/6.3,.68,1.26)
 const light=new T.Color(falls?0x5e9498:temple?0x934524:coral?0x96c23c:0x92ac31)
 const base=new T.Color(falls?0x153c44:temple?0x411910:0x1d4b20)
 function vertex(v,l,u){
  const c=base.clone().lerp(light,l)
  points.push(v.x,v.y,v.z);colors.push(c.r,c.g,c.b);uv.push(l,u)
 }
 function strip(a,b,c,e,l,u){
  const i=points.length/3
  vertex(a,l*.84,u);vertex(b,l*.71,u);vertex(c,l,Math.min(1,u+.19));vertex(e,l*.54,Math.min(1,u+.19))
  indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 for(let k=0;k<14;k++){
  const angle=k*2.39996+tilt,elevation=k/14
  const reach=scale*rand(2.07,3.32)*(1-.38*elevation**3)
  const breadth=scale*rand(.31,.51)
  const rise=reach*(.71+elevation*.78)
  const curve=reach*rand(.99,1.3)
  const radial=vec(cos(angle),0,sin(angle)),across=vec(-sin(angle),0,cos(angle))
  const brightness=rand(.43,.8)*(.6+.54*elevation)
  const rachis=u=>origin.clone().addScaledVector(radial,u*reach).addScaledVector(up,rise*u-curve*u*u)
  const n=15
  for(let j=0;j<n;j++){
   const u=j/n,A=rachis(u),B=rachis((j+1)/n)
   const w=(1-u)*.029
   strip(A,B,B.clone().addScaledVector(across,w),A.clone().addScaledVector(across,w),.62,u)
   if(!j)continue
   for(const sign of [-1,1]){
    const width=breadth*Math.pow(sin(PI*u),.59)*rand(.87,1.06)
    const C=rachis(u+.115).addScaledVector(across,width*sign)
    C.y-=width*rand(.26,.63)
    const D=C.clone().addScaledVector(radial,rand(.026,.13))
    D.y+=rand(-.09,.035)
    strip(A,B,D,C,brightness*rand(.73,1.22),u)
   }
  }
 }
 formation(p,fronds,points,indices,uv,colors)
}

function shoreline(p,start,side){
 const rand=landscapeSeed(start+57*side)
 const d=start+rand(1.8,6.2),x=trail(d)+side*rand(12.4,17.2)
 const r=rand(3.1,5.1)
 const high=side===1||start>20
 const h=rand(1.8,high?10.3:4.62)
 crag(p,x,d,h,r,h+4.4)
 for(let j=0;j<3;j++){
  const top=rand(.28,h*.9),z=d+rand(-3.8,3.8)
  crag(p,x-side*rand(1.9,3.3),z,top,r*rand(.41,.73),top+3)
 }
 if(!temple){
  for(let i=0;i<5;i++)foliage(p,i%2,x+rand(-1.75,1.75),h-.28,d+rand(-1.15,1.15),2.45,1.8,rand(-.6,.6),rand(.64,.93))
 }
 const bearing=trail(d)+side*rand(7.67,10.29)
 const base=rand(-.14,.78)
 crag(p,bearing,d,base,rand(1.4,2.55),3)
 if(temple)return
 if(rand()>.32||start===4){
  palm(p,bearing,base-.22,d,rand(4.4,7.1),-side*rand(.44,2.1))
  if(rand()<.36)palm(p,bearing+side*.71,base-.37,d+1.28,rand(3.14,5.4),side*1.2)
 }
}

// The surface of the fall follows a parabolic drop over the lip. A
// stationary pattern breaks the edge into separate streams, and two
// moving layers of ripples accelerate down that same curve.
function waterfalls(){
 const curtain=new T.ShaderMaterial({
  uniforms:{clock,pattern:{value:stoneMat.normalMap}},side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float clock;varying vec2 flow;
   void main(){
    flow=uv;
    vec3 point=position;
    point.z+=.076*uv.y*sin(33.*uv.x+4.4*uv.y-3.1*clock);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`
   uniform float clock;uniform sampler2D pattern;varying vec2 flow;
   void main(){
    float f=flow.y;
    float speed=clock*${temple?'.14':'.58'};
    float x=flow.x+.009*sin(f*14.-speed*8.+flow.x*29.);
    float water=f-speed;
    vec2 a=texture2D(pattern,vec2(x*1.3,water*.41)).rg-.5;
    vec2 b=texture2D(pattern,vec2(x*.28,water*.56)-.048*a).rg-.5;
    float noise=texture2D(pattern,vec2(x*.72,.29)).r;
    float u=x+f*.041*b.x;
    float ridges=.5+.5*sin(u*134.+sin(u*66.+b.y*4.)+a.y*2.);
    float edge=smoothstep(.0,.09,min(u,1.-u)+a.x*.05);
    float white=smoothstep(.42,.91,noise+.31*ridges+b.x+.13*a.y);
    float width=smoothstep(.2,.52,noise+.13*ridges-.39*(.5-edge*.5));
    float broken=smoothstep(.84,1.,f)*(.67+2.*b.y);
    float alpha=edge*width*smoothstep(0.,.081,f)*(1.-smoothstep(.919,1.,f));
    ${temple?`
     float heat=clamp(1.4*(.2+white+b.y-.44*ridges),.0,1.);
     vec3 color=mix(vec3(.34,.021,.008),vec3(2.55,.33,.004),heat)+vec3(1.2,.48,.04)*pow(white,4.);
     alpha*=.91;`:`
     vec3 color=mix(vec3(.072,.24,.52),vec3(.62,1.19,1.61),.19+.75*white+.21*broken);
     alpha*=.79+.12*ridges;`}
    gl_FragColor=vec4(color,alpha);
    #include <colorspace_fragment>
   }`
 })
 const spray=new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`uniform float clock;attribute vec3 drop;varying float alpha;
   void main(){
    float age=fract(drop.z+clock*(.53+.28*drop.x));
    vec3 point=position;
    point.z+=age*drop.x;
    point.y+=age*(drop.y-2.5*age);
    vec4 eye=modelViewMatrix*vec4(point,1.);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp((drop.x>.86?558.:58.)*(.35+age*.78)/max(-eye.z,.01),1.,115.);
    alpha=sin(age*3.14159)*(drop.x>.86?.13:.62);
   }`,
  fragmentShader:`varying float alpha;
   void main(){
    float mist=smoothstep(0.,.5,.5-length(gl_PointCoord-.5));
    gl_FragColor=vec4(${temple?'vec3(1.82,.36,.023)':'vec3(.39,.74,1.)'},alpha*mist);
    #include <colorspace_fragment>
   }`
 })
 for(let d=8;d<finish;d+=27){
  const side=d%2===0?-1:1,rand=landscapeSeed(d)
  const cliff=group(scene,trail(d)+side*7.39,0,-d)
  cliff.rotation.y=-side*1.21
  const p=new T.Group()
  crag(p,0,2.64,7.9,3.58,10.1,.74)
  for(let i of [-1,1]){
   crag(p,i*2.73,.76,rand(5.82,8.39),1.31,11,.92)
   crag(p,i*2.5,-.17,rand(.9,2.4),1.44,4)
  }
  for(let w=0;w<9;w++){
   const x=(w-4)*.65
   mesh(p,rock,stoneMat,x,7.74,-.7,rand(.51,1.3),rand(.22,.63),.78)
  }
  // This group is batched before moving it beside the trail.
  const rocks=combine(p,d-3,d+3)
  cliff.add(rocks)
  const pos=[],uv=[],faces=[],n=34,layers=20
  for(let j=0;j<=layers;j++)for(let i=0;i<=n;i++){
   const u=i/n,f=j/layers,k=pos.length/3
   pos.push((u-.5)*(4.97-.33*f),8.06-9.4*f*f+.13*cos(15.*u)*f,
    -.683+f*2.31+.23*sin(u*18.)+.13*cos(u*39.)+.11*sin(17.*f))
   uv.push(u,f)
   if(i&&j)faces.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
  formation(cliff,curtain,pos,faces,uv).castShadow=false
  const geo=new T.BufferGeometry(),droplets=[],params=[]
  for(let j=0;j<172;j++){
   droplets.push(rand(-2.29,2.29),rand(-.95,-.72),rand(1.14,1.91))
   params.push(rand(.35,1.72),rand(1.65,temple?4.2:3.55),rand())
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(droplets,3))
  geo.setAttribute('drop',new T.Float32BufferAttribute(params,3))
  cliff.add(new T.Points(geo,spray))
  cliff.traverse(o=>o.layers.enable(1))
  patches.push({g:cliff,start:d-3,end:d+3})
 }
}
