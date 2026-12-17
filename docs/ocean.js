'use strict'
// Stone banks, gaps and glide spans share the same route as the player.
// Store the bank profile at 25 cm intervals to pick out shallow water.
function riverProfile(){
 const width=(finish+60)*4,data=new Uint8Array(width*4)
 for(let k=0;k<width;k++){
  const d=k/4-30
  let bank=1
  for(const [l,r] of gaps)if(d>l&&d<r)bank=Math.min(bank,1-ease(Math.min(d-l,r-d)/1.4))
  data.set([128+Math.round(14*trail(d)),Math.round(bank*255),0,255],4*k)
 }
 const field=new T.DataTexture(data,width,1)
 field.magFilter=field.minFilter=T.LinearFilter
 field.needsUpdate=true
 return field
}
// Rasterize the footprint of the reef once as the cliffs are built.
// Texture gradients then supply the same irregular shoreline at every
// viewing angle, even when live reflections are switched off.
function reefShelf(){
 const w=256,h=(finish+60)*4,heights=new Uint8Array(w*h)
 const field=new T.DataTexture(heights,w,h,T.RedFormat)
 field.magFilter=field.minFilter=T.LinearFilter
 field.needsUpdate=true
 function add(x,d,top,r,depth,flat){
  if(top<-4)return
  const cx=(x+37)*w/74,cy=(d+30)*4
  const radius=r*mix(.72,1,ease((top+3.1)*3.5/depth))
  const span=Math.ceil((radius+5)*4)
  for(let iy=max(0,F(cy-span));iy<=min(h-1,cy+span);iy++){
   for(let ix=max(0,F(cx-span));ix<=min(w-1,cx+span);ix++){
    const dist=hypot((ix-cx)*74/w,(iy-cy)*.25/flat)
    const k=ix+w*iy
    heights[k]=max(heights[k],Math.round(255*ease((radius+4.25-dist)/5)))
   }
  }
 }
 return {field,add}
}

// A reflected frustum clipped to the waterline. This pass can run below
// display resolution because the moving surface scatters reflected light.
function makeWater(){
 const reef=coral?reefShelf():null
 const molten=temple||eclipse
 const reflective=!practice&&!molten&&(!ridge||coral)
 const mirror=new T.PerspectiveCamera(),reflection=new T.Matrix4()
 const capture=reflective?new T.WebGLRenderTarget(1,1):null
 // Reflect the landscape and large architecture. Small moving cues
 // and the HUD don't need a second draw in the ripple buffer.
 mirror.layers.set(1)
 for(const source of [sun,sky,fill])source.layers.enable(1)
 const uniforms={
  clock,stone:{value:tiles[0]},sunDir:{value:sunlight},view:{value:panorama},
  shelf:{value:reef?.field||null},profile:{value:reflective?riverProfile():null},lengthZ:{value:finish+60},
  detail:{value:stoneMat.normalMap},mirrorMatrix:{value:reflection},
  mirrored:{value:capture?.texture||panorama},strength:{value:0}
 }
 const lava=`
  vec2 drift=p*.105+vec2(clock*.014,sin(p.x*.73+clock*.3)*.045);
  vec2 fracture=texture2D(detail,drift*.74+vec2(clock*.006,0.)).rg-.5;
  vec3 rock=texture2D(stone,drift+.063*fracture).rgb;
  float flow=texture2D(stone,drift.yx*2.4-vec2(.025*clock,0.)).g;
  float heat=rock.g+.44*flow+.026*sin(p.y*2.+clock);
  float crack=1.-smoothstep(.064,.112,heat);
  vec3 lava=mix(vec3(.032,.003,.006)+rock*.22,vec3(1.15,.066,.002),crack);
  lava+=vec3(2.9,.85,.064)*(1.-smoothstep(.021,.069,heat));
  gl_FragColor=vec4(lava,1.);`
 const water=`
  vec3 eye=normalize(cameraPosition-world);
  float dist=length(cameraPosition-world);
  float seconds=clock*.11;
  vec2 wind=vec2(seconds,.35*seconds);
  vec2 shortWave=texture2D(detail,p*.35+wind).rg-.5;
  vec2 longWave=texture2D(detail,p*.092-wind*.35).rg-.5;
  vec2 ripple=.47*shortWave+.76*longWave;
  ripple+=vec2(.026*cos(1.7*p.x+2.4*p.y+clock),.032*sin(7.*p.y+.85*p.x+clock*1.8+longWave.x*8.));
  ripple*=1.-.71*smoothstep(4.,28.,dist);
  vec3 normal=normalize(vec3(ripple.x,1.,ripple.y));
  vec3 ray=reflect(-eye,normal);
  float fresnel=pow(1.-clamp(dot(eye,normal),.0,1.),4.);
  vec2 skyUV=vec2(.5+ray.x*.39,.45+ray.y*.47);
  vec3 skyLight=texture2D(view,skyUV).rgb;
  vec2 st=.5+.5*projected.xy/max(projected.w,.05);
  st+=ripple*vec2(.092,.24);
  vec2 edge=smoothstep(vec2(.0),vec2(.045),min(st,1.-st));
  vec3 reflection=mix(skyLight,texture2D(mirrored,clamp(st,.001,.999)).rgb,strength*edge.x*edge.y);
  vec2 river=texture2D(profile,vec2((30.-p.y)/lengthZ,.5)).rg;
  float side=abs(p.x-(river.x*255.-128.)/14.);
  float shallows=(1.-smoothstep(3.55,7.8,side))*river.y;
  float chop=sin(.86*p.x+1.67*p.y-clock+longWave.y*3.);
  vec3 deep=${coral?'vec3(.008,.192,.225)':falls?'vec3(.008,.077,.153)':'vec3(.007,.076,.068)'};
  vec3 shallow=${coral?'vec3(.036,.58,.51)':falls?'vec3(.084,.33,.55)':'vec3(.033,.184,.16)'};
  vec3 bed=mix(deep,shallow,shallows*.88+longWave.y*.31);
  ${coral?`
   vec2 seaFloor=vec2((p.x+37.)/74.,(30.-p.y)/lengthZ);
   float shelfDepth=texture2D(shelf,seaFloor+.003*longWave).r;
   vec3 reefBlue=mix(vec3(.003,.089,.214),vec3(.023,.513,.503),clamp(shelfDepth+.65*longWave.y+.21,0.,1.));
   float caustic=1.-smoothstep(.012,.083,abs(shortWave.y-longWave.x));
   float foamLine=.75+.14*shortWave.x+.13*longWave.y+.053*chop;
   float edgeFoam=(1.-smoothstep(.016,.132,abs(shelfDepth-foamLine)))*smoothstep(-.11,.29,shortWave.x+.11);
   bed=reefBlue*(.94+.119*chop+longWave.x)+shelfDepth*(caustic*.112+edgeFoam*.51)*vec3(.8,.95,1.);
  `:''}
  vec3 color=mix(bed,reflection,clamp(.235+.74*fresnel,.2,.96));
  float alignment=max(0.,dot(ray,normalize(sunDir)));
  float sun=pow(alignment,1100.)*4.+pow(alignment,140.)*.48;
  color+=sun*vec3(1.8,1.51,.93);
  float line=side-3.45+chop*.21+shortWave.y*.28;
  float foam=(1.-smoothstep(.015,.35,abs(line)))*smoothstep(.55,1.,river.y)*smoothstep(-.2,.26,shortWave.x);
  color+=foam*vec3(.36,.44,.38);
  gl_FragColor=vec4(color,1.);`
 const river=mesh(scene,new T.PlaneGeometry(74,finish+60),new T.ShaderMaterial({
  transparent:later||outer,depthWrite:true,uniforms,
  vertexShader:`varying vec3 world;varying vec4 projected;uniform mat4 mirrorMatrix;
   void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    world=w.xyz;projected=mirrorMatrix*w;
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`uniform sampler2D view,stone,mirrored,profile,shelf,detail;
   uniform vec3 sunDir;uniform float clock,strength,lengthZ;
   varying vec3 world;varying vec4 projected;
   void main(){
    vec2 p=world.xz;
    ${molten?lava:water}
    ${outer?`float shore=1.-smoothstep(21.,34.,abs(p.x));
     gl_FragColor.a=shore*(1.-smoothstep(26.,44.,distance(p,cameraPosition.xz)));
     if(gl_FragColor.a<.004)discard;`:''}
    ${later?'gl_FragColor.a=1.-smoothstep(12.,28.,distance(p,cameraPosition.xz));':''}
    #include <colorspace_fragment>
   }`
 }),0,-.82,-finish/2)
 river.rotation.x=-PI/2
 river.castShadow=false
 river.renderOrder=outer?1:later?-2:14
 const look=vec(),plane=new T.Plane(),clip=new T.Vector4(),corner=new T.Vector4()
 let lastCapture=-Infinity
 function reflect(scale=1,interval=0){
  if(!capture||!river.visible||scale<=0||camera.position.y<river.position.y+.1){
   uniforms.strength.value=0
   return
  }
  const w=Math.round(cv.width*scale),h=Math.round(cv.height*scale)
  if(t>=lastCapture&&t-lastCapture<interval&&w===capture.width&&h===capture.height&&uniforms.strength.value)return
  lastCapture=t
  if(w!==capture.width||h!==capture.height)capture.setSize(max(1,w),max(1,h))
  camera.updateMatrixWorld()
  mirror.position.copy(camera.position)
  mirror.position.y=2*river.position.y-camera.position.y
  camera.getWorldDirection(look)
  look.y=-look.y
  mirror.up.set(0,1,0).applyQuaternion(camera.quaternion)
  mirror.up.y=-mirror.up.y
  mirror.lookAt(look.add(mirror.position))
  mirror.updateMatrixWorld()
  const projection=mirror.projectionMatrix.copy(camera.projectionMatrix),e=projection.elements
  // Add a small border for refraction at the edges of the screen.
  e[0]*=.91;e[5]*=.91
  reflection.multiplyMatrices(projection,mirror.matrixWorldInverse)
  // Oblique near plane rejects the underwater side of cliffs and piers.
  plane.setComponents(0,1,0,-river.position.y+.02).applyMatrix4(mirror.matrixWorldInverse)
  clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
  corner.set((Math.sign(clip.x)+e[8])/e[0],(Math.sign(clip.y)+e[9])/e[5],-1,(1+e[10])/e[14])
  clip.multiplyScalar(2/clip.dot(corner))
  e[2]=clip.x;e[6]=clip.y;e[10]=clip.z+1;e[14]=clip.w
  mirror.projectionMatrixInverse.copy(projection).invert()
  const target=renderer.getRenderTarget(),shadows=renderer.shadowMap
  const {autoUpdate,needsUpdate}=shadows
  try{
   river.visible=false
   shadows.autoUpdate=shadows.needsUpdate=false
   renderer.setRenderTarget(capture)
   renderer.render(scene,mirror)
   uniforms.strength.value=1
  }finally{
   renderer.setRenderTarget(target)
   river.visible=true
   shadows.autoUpdate=autoUpdate;shadows.needsUpdate=needsUpdate
  }
 }
 return {river,reflect,reef}
}
