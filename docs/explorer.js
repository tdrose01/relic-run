const tau=2*Math.PI,clip01=n=>max(0,min(1,n)),mix=(a,b,f)=>a+(b-a)*f
function ease(n){n=clip01(n);return n*n*(3-2*n)}
const progressKey='relic-run.expedition.1'
function readBook(){
 let book
 try{book=JSON.parse(localStorage.getItem(progressKey))}catch{}
 // The first release did not store victories. Carry over the player's reported clear.
 if(!book?.jungle||!book.creek)book={jungle:{clear:true},creek:{}}
 book.falls??={};book.temple??={};book.ridge??={}
 return book
}
function writeBook(book){
 try{localStorage.setItem(progressKey,JSON.stringify(book));return true}catch{return false}
}
function stars(entry){return Number(!!entry.clear)+Number(!!entry.all)+Number(!!entry.perfect)}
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
 function crocodile(){
   let root=group(scene),snout=group(root,-7,5,0)
   const hide=0x4e5230,belly=0x9c895b,deep=0x303521
   sculpt(root,g=>{
     orb(g,deep,-14,5,0,16,6.4,7);orb(g,belly,-10,2.6,0,13,3,7.2)
     rod(g,hide,[-23,5,0],[-44,2,-1],4,cone)
     for(let j=-2;j<=2;j++)for(let i=-28;i<-6;i+=3.2){
       const f=1-((i+14)/16)**2
       mesh(g,rock,pick([0x555b31,0x5a5739,0x353925]),i,6+5.5*f-j*j*.64,2.43*j,1.84,range(1,2.2),1.34)
     }
     orb(g,belly,3,2.82,0,14.54,2.53,5.86)
     orb(g,0x843a32,3,4.44,0,13,1.29,5.4)
     for(let d of [-1,1]){
       for(let k=-2;k<=14;k+=2.67)mesh(g,cone,0xf8e8c2,k,5.06,d*(4.5-.012*k*k),.67,range(2.1,3.72),.72)
       orb(g,hide,-15,3,d*6,4,2.8,2)
       for(let k=0;k<4;k++)orb(g,deep,-13+k,1,d*(7.4+.28*k),1.7,.74,.65)
     }
   })
   sculpt(snout,g=>{
     orb(g,hide,4,3.65,0,9.8,4.45,7)
     orb(g,hide,11.2,2.26,0,13,2.9,5.36)
     orb(g,hide,21,2.63,0,3.8,3.15,4)
     for(let d of [-1,1]){
       orb(g,hide,2,7,d*4.32,4.2,2.5,2.73)
       orb(g,0xe7b435,3,7,d*6.76,1.17,1.16,.46)
       orb(g,0x101823,3.4,7,d*7.1,.34,1,.25)
       rod(g,deep,[.1,8.3,d*6.5],[6,8,d*6.5],.81)
       orb(g,0x15241f,22,5.46,d*1.8,.95,.56,.82)
       for(let k=3;k<24;k+=2.5)mesh(g,cone,0xffebc4,k,.02,d*(4.5-.013*(k-10)**2),.68,range(2.2,4.2),.84).rotation.z=Math.PI
       for(let i=0;i<13;i++)mesh(g,rock,pick([0x76704a,0x494731,0x4a5237]),i*1.67,3.9+max(0,3-i*.44),d*3.64,1.1,.76,1.21)
     }
   })
   return {root,snout}
 }
