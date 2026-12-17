'use strict'
// Keep the HUD outside the lens passes. A small light buffer holds bright
// light sources in RGB and sky visibility in alpha for the scattering pass.
const renderIsland=(()=>{
 if(practice||!renderer.capabilities.isWebGL2)return ()=>renderer.render(scene,camera)
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const frameBuffer=new T.WebGLRenderTarget(1,1,{
  type:hdr?T.HalfFloatType:T.UnsignedByteType,depthTexture:new T.DepthTexture(1,1)
 })
 const light=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const blur=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2)),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
 quad.frustumCulled=false
 const uniforms={
  beauty:{value:frameBuffer.texture},depthMap:{value:frameBuffer.depthTexture},
  lamps:{value:light.texture},haze:{value:blur.texture},pixel:{value:new T.Vector2()},
  disk:{value:new T.Vector2()},tint:{value:sun.color},exposure:{value:falls?1.09:eclipse?.98:ridge?.89:.95},
  aspect:{value:1},rush:{value:0},daylight:{value:0}
 }
 function pass(body){
  return new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
    varying vec2 v;
    uniform sampler2D beauty,depthMap,lamps,haze;
    uniform vec2 pixel,disk;
    uniform vec3 tint;
    uniform float exposure,aspect,rush,daylight;
    float rangeAt(vec2 p){
     float z=texture2D(depthMap,p).r;
     return .07/(1.-z*(1.-.07/115.));
    }
    float luminance(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
    void main(){${body}}
   `})
 }
 const extract=pass(`
  vec4 sum=vec4(0.);
  for(int i=0;i<4;i++){
   vec2 p=v+pixel*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);
   vec3 c=texture2D(beauty,p).rgb;
   sum+=vec4(min(c,vec3(2.))*smoothstep(.46,1.25,luminance(c)),smoothstep(36.,57.,rangeAt(p))*smoothstep(.05,.39,luminance(c)));
  }
  gl_FragColor=.25*sum;
 `)
 const scatter=pass(`
  vec3 bloom=vec3(0.);
  vec2 p=vec2(1.,0.);
  // Gather only unobstructed light along the path to the visible sky.
  // Jitter the quarter-resolution samples to avoid rings around leaves.
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  float sky=0.;
  for(int i=0;i<16;i++){
   float u=(float(i)+.5)/16.;
   p=mat2(-.7374,.6755,-.6755,-.7374)*p;
   bloom+=texture2D(lamps,v+pixel*p*(2.+u*24.)).rgb;
   float t=(float(i)+jitter)/16.;
   vec2 ray=mix(v,disk,t*.97);
   vec2 border=smoothstep(vec2(0.),vec2(.06),min(ray,1.-ray));
   sky+=texture2D(lamps,ray).a*border.x*border.y*(.41+1.12*t);
  }
  gl_FragColor=vec4(bloom,sky)/16.;
 `)
 const finishPass=pass(`
  vec3 c=texture2D(beauty,v).rgb;
  vec2 offset=v-vec2(.5,.56);
  float radius=length(offset*vec2(aspect,1.));
  float depth=rangeAt(v);
  // Smooth high-contrast edges along their tangent, leaving stone grain
  // and small markings alone. This avoids a multisampled HDR depth target.
  vec2 dx=vec2(pixel.x,0.),dy=vec2(0.,pixel.y);
  vec2 slope=vec2(luminance(texture2D(beauty,v+dx).rgb-texture2D(beauty,v-dx).rgb),
                  luminance(texture2D(beauty,v+dy).rgb-texture2D(beauty,v-dy).rgb));
  float contrast=length(slope);
  if(contrast>.095){
   vec2 stepUV=pixel*vec2(-slope.y,slope.x)/contrast*.82;
   vec3 avg=.5*(texture2D(beauty,v+stepUV).rgb+texture2D(beauty,v-stepUV).rgb);
   c=mix(c,avg,.57*smoothstep(.095,.35,contrast));
  }
  // Short shutter on nearby peripheral scenery. Keep the lane and
  // distant obstacles sharp while running or flying toward them.
  float shutter=rush*smoothstep(.25,.89,radius)*(1.-smoothstep(5.,18.,depth));
  if(shutter>.001){
   vec2 delta=offset*shutter*.006;
   c=(c*2.+texture2D(beauty,v-delta).rgb+texture2D(beauty,v+delta).rgb+
      texture2D(beauty,v-delta*2.).rgb+texture2D(beauty,v+delta*2.).rgb)/6.;
  }
  // Opposing depth samples darken concave joins without darkening
  // flat slopes or outlining the runner against the sky.
  float occlusion=0.;
  for(int i=0;i<4;i++){
   float a=float(i)*.785398;
   vec2 d=vec2(cos(a),sin(a))*vec2(1./aspect,1.)*clamp(.088/depth,.003,.027);
   vec2 dz=depth-vec2(rangeAt(v+d),rangeAt(v-d));
   float cavity=smoothstep(.025,.27,dz.x+dz.y);
   occlusion+=cavity*(1.-smoothstep(.35,1.3,max(abs(dz.x),abs(dz.y))));
  }
  c*=1.-.135*occlusion;
  vec4 air=texture2D(haze,v);
  float r=length((v-disk)*vec2(aspect,1.));
  float openSky=smoothstep(29.,58.,depth);
  float scatter=air.a*(1.-.63*openSky)*exp(-3.8*r);
  float halo=exp(-20.*r)*(.086+.25*air.a)+openSky*.16*exp(-42.*r);
  c+=daylight*tint*(.344*scatter+halo)+air.rgb*.206;
  c*=exposure;
  // Filmic shoulder for sunlit stone and fire, cool lift in shade.
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
  c+=vec3(.004,.008,.014)*(1.-smoothstep(.0,.23,luminance(c)));
  c=mix(vec3(luminance(c)),c,.948);
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
  #include <colorspace_fragment>
 `)
 const direction=vec(),reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
 function draw(mat,output){
  quad.material=mat
  renderer.setRenderTarget(output)
  renderer.render(quad,lens)
 }
 return ()=>{
  const {width,height}=cv
  if(width!==frameBuffer.width||height!==frameBuffer.height){
   frameBuffer.setSize(width,height)
   for(const target of [light,blur])target.setSize(Math.ceil(width/4),Math.ceil(height/4))
   uniforms.pixel.value.set(1/width,1/height)
  }
  reflectWater(graphics.reflection,graphics.interval)
  renderer.setRenderTarget(frameBuffer)
  renderer.render(scene,camera)
  direction.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
  const front=-direction.z
  if(front>.01)direction.applyMatrix4(camera.projectionMatrix)
  uniforms.disk.value.set(.5+.5*direction.x,.5+.5*direction.y)
  uniforms.aspect.value=camera.aspect
  uniforms.daylight.value=ease((front-.63)/.28)*(falls?.54:1.)
  uniforms.rush.value=reduceMotion.matches||state!=='play'?0:clamp(abs(speed)/6.55,0,1)
  draw(extract,light)
  draw(scatter,blur)
  draw(finishPass,null)
 }
})()
