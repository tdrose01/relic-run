const tau=2*Math.PI,clip01=n=>max(0,min(1,n)),mix=(a,b,f)=>a+(b-a)*f
function ease(n){n=clip01(n);return n*n*(3-2*n)}
function soundOn(){
 if(!window.AudioContext)return
 if(!audio)audio=new AudioContext()
 if(audio.state==='suspended')audio.resume()
 if(soundscape)return
 let master=audio.createGain(),wash=audio.createGain(),filter=audio.createBiquadFilter(),src=audio.createBufferSource()
 const noise=audio.createBuffer(2,3*audio.sampleRate,audio.sampleRate)
 for(let side=0;side<2;side++){
   let data=noise.getChannelData(side)
   for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
 }
 master.gain.value=muted?0:1;master.connect(audio.destination)
 filter.type='lowpass';filter.frequency.value=780
 src.buffer=noise;src.loop=true;wash.gain.value=.056
 src.connect(filter).connect(wash).connect(master);src.start()
 soundscape={master,wash,noise,nextBird:t+1.7,nextNote:t+1,note:0,nextFoot:t}
}
function chime(freq,end,d,amount,offset=0,pan=0,type='sine'){
 if(!soundscape||muted)return
 const osc=audio.createOscillator(),vol=audio.createGain(),now=audio.currentTime+offset
 osc.type=type;osc.frequency.setValueAtTime(freq,now);osc.frequency.exponentialRampToValueAtTime(end,now+d)
 vol.gain.setValueAtTime(.00001,now);vol.gain.linearRampToValueAtTime(amount,now+min(.014,.1*d));vol.gain.exponentialRampToValueAtTime(.00001,now+d)
 osc.connect(vol)
 if(audio.createStereoPanner&&pan){let stereo=audio.createStereoPanner();stereo.pan.value=pan;vol.connect(stereo).connect(soundscape.master)}
 else vol.connect(soundscape.master)
 osc.start(now);osc.stop(now+d+.02)
}
function tone(freq,d=.11,end=freq){
 if(freq===820){chime(988,988,.31,.066);chime(1480,1480,.49,.049,.065);return}
 if(freq===420){[392,494,587,784,988,1175].forEach((a,i)=>chime(a,a,1,.067,i*.115));return}
 chime(freq,end,d*1.4,.058,0,0,'triangle')
}
function listen(){
 let s=soundscape
 if(!s)return
 let active=state==='play'&&!muted
 if(s.active!==active){s.master.gain.setTargetAtTime(muted||state==='pause'?0:1,audio.currentTime,.032);s.wash.gain.setTargetAtTime(active?.056:0,audio.currentTime,.15);s.active=active}
 if(!active)return
 if(t>s.nextBird){
   let pan=sin(t*5.3),f=1780+320*pan
   chime(f,f*1.52,.18,.012,0,pan);chime(f*1.28,f*.83,.25,.013,.2,pan);s.nextBird=t+5+3*(1+pan)
 }
 if(t>s.nextNote){
   let n=s.note++%16,f=[196,294,330,392,494,440,330,294,165,247,330,392,440,330,294,247][n]
   chime(f,f,1.5,.021,0,.4*sin(n))
   if(n%4===0)chime(f/2,f/2,3,.033,0,0,'triangle')
   s.nextNote=t+(n%4===3?1.32:.66)
 }
}
 let rnd=719
 function random(){rnd=rnd*16807%2147483647;return rnd/2147483647}
 const range=(a,b)=>mix(a,b,random()),pick=l=>l[F(random()*l.length)]
 const paints=new Map(),mat=(color,gloss=0)=>{
   if(color.isMaterial)return color
   const key=color+':'+gloss
   if(!paints.has(key))paints.set(key,gloss?new T.MeshPhongMaterial({color,shininess:gloss,specular:0xb89962}):new T.MeshLambertMaterial({color}))
   return paints.get(key)
 }
 const unit=new T.BoxGeometry(),ball=new T.SphereGeometry(1,lite?10:20,lite?7:15),small=new T.SphereGeometry(1,9,7),rock=new T.DodecahedronGeometry(1,0),gem=new T.OctahedronGeometry(1),pipe=new T.CylinderGeometry(1,1,1,lite?7:12),cone=new T.ConeGeometry(1,1,8),disc3=new T.CylinderGeometry(1,1,1,32)
 const group=(p,X=0,Y=0,Z=0)=>{let g=new T.Group();p.add(g);g.position.set(X,Y,Z);return g}
 function mesh(p,geo,color,X=0,Y=0,Z=0,w=1,h=1,d=1){
   let m=new T.Mesh(geo,mat(color));m.position.set(X,Y,Z);m.scale.set(w,h,d);p.add(m);m.castShadow=m.receiveShadow=true;return m
 }
 function orb(p,col,X,Y,Z,w,h=w,d=w){return mesh(p,ball,col,X,Y,Z,w,h,d)}
 function block(p,col,X,Y,Z,w,h,d){return mesh(p,unit,col,X,Y,Z,w,h,d)}
 const up=vec(0,1,0)
 function aim(m,a,b,r){
   let delta=b.clone().sub(a)
   m.position.lerpVectors(a,b,.5);m.scale.set(r,delta.length(),r);m.quaternion.setFromUnitVectors(up,delta.normalize())
   return m
 }
 function rod(p,col,a,b,r,geo=pipe){return aim(mesh(p,geo,col),vec(...a),vec(...b),r)}
 // Bake fixed parts into a single draw call, retaining sculpted normals and vertex tint.
 let fixed=lite?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const bakedSun=vec(-.45,.72,.55).normalize(),bakedRim=vec(-.35,.54,-.76).normalize()
 function bake(parent,src,cast=true){
   src.updateMatrixWorld(true)
   let vertices=[],normals=[],colors=[],indices=[],p=vec(),n=vec(),normal=new T.Matrix3()
   src.traverse(m=>{
     if(!m.isMesh)return
     let geo=m.geometry,{position,normal:norm,color}=geo.attributes,offset=vertices.length/3
     normal.getNormalMatrix(m.matrixWorld)
     let col=m.material.color
     for(let i=0;i<position.count;i++){
       p.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld)
       n.fromBufferAttribute(norm,i).applyNormalMatrix(normal)
       vertices.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z)
       let light=1
       colors.push(col.r*(color?color.getX(i):1)*light,col.g*(color?color.getY(i):1)*light,col.b*(color?color.getZ(i):1)*light)
     }
     if(geo.index)for(let j of geo.index.array)indices.push(j+offset)
     else for(let j=0;j<position.count;j++)indices.push(j+offset)
   })
   let geo=new T.BufferGeometry()
   for(let [key,data] of [['position',vertices],['normal',normals],['color',colors]])geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
   geo.setIndex(indices)
   let m=mesh(parent,geo,lite&&parent!==scene?new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}):fixed);m.castShadow=cast;return m
 }
 function sculpt(parent,fn){let g=new T.Group();fn(g);return bake(parent,g)}
 const masonry=new T.BoxGeometry(1,1,1,3,3,3)
 {
   let {position:p}=masonry.attributes,colors=[]
   for(let i=0;i<p.count;i++){
     let X=p.getX(i),Y=p.getY(i),Z=p.getZ(i),edge=[X,Y,Z].filter(j=>abs(j)>.48).length
     let shade=(.62+Y*.67)*(edge===3?.82:1)
     colors.push(shade,shade,shade)
     const chamfer=a=>Math.sign(a)*(abs(a)>.48?.5-(edge-1)*.033:.394)
     p.setXYZ(i,chamfer(X),chamfer(Y),chamfer(Z))
   }
   masonry.setAttribute('color',new T.Float32BufferAttribute(colors,3));masonry.computeVertexNormals()
 }
 // Soft ground contact and treasure bloom
 function radial(color,opacity){
   let cv=document.createElement('canvas');cv.width=cv.height=64
   let ctx=cv.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
   g.addColorStop(0,'white');g.addColorStop(.45,'#ffffff99');g.addColorStop(1,'#ffffff00');ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
   return new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),color,transparent:true,opacity,depthWrite:false})
 }
 // The upper jaw pivots around the same hinge as the original hazard.
 // Body sections run from tail to nose, with the pale jaw and gum line
 // sculpted separately so they stay attached throughout each bite.
 function crocodile(){
   const root=group(scene),snout=group(root,-7,5,0),rand=landscapeSeed(145)
   const hide=0x666b3c,belly=0xb8a37a,deep=0x353922
   const scales=new T.MeshPhongMaterial({vertexColors:true,shininess:21,specular:0x564b36,side:T.DoubleSide})
   scales.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 pattern;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n pattern=position;')
    shader.fragmentShader='varying vec3 pattern;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     if(diffuseColor.g>diffuseColor.b*1.65&&diffuseColor.g>diffuseColor.r*.88){
      vec2 chart=vec2(pattern.x*.94,pattern.y*1.4+pattern.z*.73);
      chart.y+=.139*sin(chart.x*2.2);
      chart.x+=.47*mod(floor(chart.y),2.);
      vec2 edge=abs(fract(chart)-.5);
      float scale=1.-smoothstep(.31,.51,length(pow(edge,vec2(1.18))));
      float speck=fract(52.91*fract(dot(floor(chart),vec2(.071,.0033))));
      diffuseColor.rgb*=.61+.43*scale+.31*speck;
     }`)
   }
   function tissue(p,color,cuts){
    const geo=new T.BufferGeometry(),vertices=[],faces=[],n=21
    for(const [i,[x,y,w,h,z=0]] of cuts.entries()){
     for(let j=0;j<n;j++){
      const q=j*tau/n
      vertices.push(x,y+sin(q)*h,z+cos(q)*w)
      if(i){
       const a=i*n+j,b=i*n+(j+1)%n
       faces.push(a-n,a,b,b,b-n,a-n)
      }
     }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.setIndex(faces);geo.computeVertexNormals()
    mesh(p,geo,color)
   }
   const body=sculpt(root,p=>{
    tissue(p,hide,[[-42,1,.01,.01,3],[-35,2,1.52,1.48,2],[-29,3,3.42,2.71],[-23,4.2,5.61,4.29],[-17,5.3,6.8,5.24],[-12,5.34,7,5.48],[-8,5.23,6.77,4.95],[-4,4.22,5.74,3.68],[0,4.1,.01,.01]])
    tissue(p,belly,[[-12,3,.01,.01],[-7,3.3,6.41,2.13],[0,2.94,5.86,2.33],[5,2.63,4.76,1.9],[11,2.68,3.52,1.52],[15.1,2.91,2.94,1.45],[17,3.24,1.85,1.04],[17.72,3.51,.01,.01]])
    orb(p,0x84362c,4.5,4.19,0,12.8,1.02,4.25)
    orb(p,0xb15646,2.79,4.52,0,9.61,.89,3.7)
    for(let x=-32;x<-6;x+=2.26){
     const f=Math.sqrt(max(0,1-((x+13.6)/22)**2))
     for(let k=-2;k<=2;k++){
      const w=abs(k)===2?.73:1
      const scute=mesh(p,rock,rand()>.46?deep:hide,x,10.77*f-.39*k*k-abs(x+13)*.057,2.11*f*k,1.51,.96*w,1.13*f)
      scute.rotation.z=-.15
      scute.rotation.x=.19*k
     }
    }
    for(const side of [-1,1]){
     for(let i=0;i<12;i++){
      const x=-1+i*1.51
      mesh(p,cone,0xf3ddb0,x,4.79-.033*x,side*(5.09-.135*x),.389,rand(1.26,2.5),.41).rotation.z=rand(-.07,.16)
     }
     orb(p,hide,-10,3.94,side*5.95,3.67,2.8,2.12)
     rod(p,hide,[-10,4,side*5.92],[-14,2.2,side*7.88],1.42)
     orb(p,deep,-13.81,2.17,side*7.81,1.52,1.29,1.23)
     rod(p,hide,[-14,2,side*7.81],[-11,.98,side*8.15],1.04)
     for(let k=0;k<4;k++){
      const z=(7.14+.6*k)*side
      orb(p,hide,-10.24,.75,z,1.74,.52,.44)
      rod(p,deep,[-9,.72,z],[-8.21,.42,z],.25,cone)
     }
    }
   })
   const head=sculpt(snout,p=>{
    tissue(p,hide,[[-5.5,2.8,.01,.01],[-3,3.1,5.21,3.71],[2.4,3.4,6.4,4.41],[7,2.7,5.87,3.68],[11,2.29,4.95,2.96],[16,1.64,3.78,2.39],[19,1.5,3.46,2.21],[22,1.95,3.71,2.65],[24.2,1.82,2.81,2.41],[24.9,1.44,.01,.01]])
    orb(p,0x953832,11.11,-.29,0,12.43,.93,4.09)
    for(const side of [-1,1]){
     orb(p,hide,3.37,6.6,side*4.61,3.71,2.28,2.29)
     orb(p,deep,4.56,6.59,side*6.15,1.94,1.31,.81)
     orb(p,0xe3ac38,4.82,6.69,side*6.65,1.17,1.02,.49)
     orb(p,0x07100d,5.03,6.82,side*7.04,.29,.91,.19)
     orb(p,0xfff1cb,5.15,7.24,side*7.21,.21,.18,.08)
     rod(p,hide,[1.2,7.89,side*5.94],[6.8,7.67,side*5.9],.72)
     orb(p,hide,22.92,4.11,side*1.86,1.29,1,.99)
     orb(p,0x162017,23.31,4.81,side*1.93,.72,.36,.664)
     for(let i=0;i<14;i++){
      const x=2.3+1.56*i
      mesh(p,cone,0xfde8c5,x,-.86,side*(5.74-.135*x),.432,i%4===2?3.33:rand(1.42,2.34),.42).rotation.z=PI+rand(-.13,.08)
     }
    }
   })
   body.material=head.material=scales
   return {root,snout}
 }
