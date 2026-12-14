'use strict'
// Expedition motion library. Root, pelvis, chest, gaze and two sets of leg
// targets and arm channels. Distances in metres, rotations in radians.
const clips={}, channels=36, sides=[[1,'L',12],[-1,'R',24]]
const motionReady=(async()=>{
 const res=await fetch('expedition/steps.bin')
 if(!res.ok)throw new Error('Motion data unavailable')
 const buf=await res.arrayBuffer()
 const bytes=new DataView(buf).getUint16(0,true)
 const lengths=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,2,bytes)))
 let off=2+bytes
 for(const [name,count] of Object.entries(lengths)){
  clips[name]=Float32Array.from(new Int16Array(buf,off,count*channels),v=>v*.0001)
  off+=count*channels*2
 }
})()
const samplePose=()=>new Float32Array(channels)
function sample(out,clip,phase,loop=true,alpha=1){
 const n=clip.length/channels,frame=loop?(phase%1)*n:clip01(phase)*(n-1),i=F(frame)
 const k=i*channels,l=(loop?(i+1)%n:min(i+1,n-1))*channels
 for(let j=0;j<channels;j++)out[j]=mix(out[j],mix(clip[k+j],clip[l+j],frame-i),alpha)
 return out
}
function morph(out,p,weight){
 for(let i=0;i<channels;i++)out[i]+=weight*(p[i]-out[i])
 return out
}
function mirror(p){
 for(let i=0;i<12;i++){let x=p[i+12];p[i+12]=p[i+24];p[i+24]=x}
 for(let i of [0,4,5,7,8,10,11,12,15,17,19,21,24,27,29,31,33])p[i]*=-1
}
function rest(){
 rig={speed:0,cycle:.19,drive:0,impact:0,land:1,air:0,lean:0,brake:0,aim:0,heading:0,
  gait:samplePose(),pose:samplePose(),pins:[{},{}],rollVisual:1,stop:null,blendFrom:samplePose(),cross:1,
  sway:0,shake:0,bounce:0,blink:1.82,blinkIndex:0,age:0,wind:0}
 atEase(rig.pose,0)
}
let rig
function atEase(p,t){
 // Mostly supporting the weight on one leg, with a slower transfer to the other.
 const swing=sin(t*.87+.9),weight=Math.tanh(1.69*swing),breath=sin(t*2.1)+.31*sin(t*4.2-.9)
 const pivot=.09*sin(t*.82)+.044*weight,watch=.26*sin(t*.96-.41)+.07*sin(2.16*t)
 const follow=state==='intro'?ease((t-.33)/.86)*(1-ease((t-2.2)/1.8)):0
 p.set([
  .03*weight,.936+.003*breath-.004*(1-weight*weight),-.014,
  .036,-.069+.026*swing,.036*weight, .075+.017*sin(t*1.6)-.016*breath,.035+pivot-.16*follow,-.045*weight,
  .045+.041*sin(t*1.72)+.036*sin(.48*t+.6)-.1*follow,watch-.66*follow,-.048*weight+.033*sin(1.69*t),
 ])
 for(let [d,k,i] of sides){
  let f=sin(t*1.44+d)+.38*sin(2.73*t+d)
  p.set([d*.144,.093,d*.074,.036*d,.004,d*.14,.19+.044*d+.032*f,d*(.186+.024*breath),
   -.282-.073*d-.049*f,-d*.094,.075,.16+.06*sin(t*1.4+.8*d)],i)
 }
}
const stance=samplePose(),flight=samplePose()
function strideLength(v){
 return v<1.5?mix(.47,1.38,Math.pow(max(0,v)/1.5,.71)):v<3.2?mix(1.38,2.25,(v-1.5)/1.7):mix(2.25,3.43,clip01((v-3.2)/3.35))
}
function locomotion(g,v,u,t){
 atEase(stance,t)
 if(v<.02){g.set(stance);return}
 const jogging=clip01((v-1.54)/1.66),running=clip01((v-3.2)/3.35)
 sample(g,clips.walk,u)
 if(jogging)sample(g,clips.jog,u,true,jogging)
 if(running)sample(g,clips.run,u,true,running)
 if(v<1.5){
  const scale=strideLength(v)/1.38
  for(let [d,k,i] of sides){
   g[i+2]*=scale;g[i+1]=.093+(g[i+1]-.093)*scale;g[i+4]*=scale
  }
  morph(g,stance,1-ease(v/.62))
 }
}
// Characters are posed in local space. Foot targets and handholds can be
// specified directly, independent of the clip and the third-person camera.
const quat=(x=0,y=0,z=0,order='YXZ')=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,order))
const offset=(b,x,y,z)=>vec(x,y,z).applyQuaternion(b.quaternion).add(b.position)
function setJoint(id,pos,rotation){
 const b=bones[id];b.position.copy(pos);b.quaternion.copy(rotation);return b
}
function place(id,parent,q){
 const v=pivots[id].clone().sub(pivots[parent.name])
 return setJoint(id,v.applyQuaternion(parent.quaternion).add(parent.position),q)
}
function hinge(a,b,bend,len1,len2){
 // Analytic two-link solution. Keep a small bend at full extension so the
 // elbow or knee never locks and flips to the other side of the body.
 let dir=b.clone().sub(a),d=clamp(dir.length(),abs(len1-len2)+.02,len1+len2-.0022)
 dir.normalize()
 const mid=(len1*len1-len2*len2+d*d)/(2*d)
 let v=bend.addScaledVector(dir,-bend.dot(dir))
 if(v.lengthSq()<.00001)v=vec(1,0,0).cross(dir)
 return [a.clone().addScaledVector(dir,mid).addScaledVector(v.normalize(),Math.sqrt(max(0,len1*len1-mid*mid))),a.clone().addScaledVector(dir,d)]
}
function boneAngle(a,b,axis){
 const y=a.clone().sub(b).normalize(),z=axis.clone().cross(y).normalize(),x=y.clone().cross(z)
 return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function solvePair(name1,name2,base,goal,bend,l1,l2,axis){
 const [mid,end]=hinge(base,goal,bend,l1,l2)
 setJoint(name1,base,boneAngle(base,mid,axis))
 setJoint(name2,mid,boneAngle(mid,end,axis))
 return end
}
function soleHeight(angle){
 return .093*cos(angle)+(angle<0?-.077:.13)*sin(angle)+(angle>0?.039*(1-cos(angle)):0)
}
function spine(p,fold=0){
 const q1=quat(p[3],p[4],p[5]),q2=quat(p[6],p[7],p[8]),q3=quat(p[9],p[10],p[11])
 const hips=setJoint('hips',vec(p[0],p[1],p[2]),q1)
 const mid=place('mid',hips,q1.clone().slerp(q2,.69))
 const rib=place('rib',mid,q2)
 const neck=place('neck',rib,q2.clone().slerp(q3,.61))
 place('head',neck,q3)
 const pack=place('pack',rib,q2.clone().multiply(quat(.046*rig.bounce+.051*fold,.07*rig.sway,.035*rig.sway)))
 pack.position.add(vec(.009*rig.sway,.018*rig.bounce-.026*fold,.048*fold-.008*abs(rig.bounce)).applyQuaternion(q2))
 pack.scale.z=1-.31*fold
 return hips
}
function arm(p,d,k,i,reach){
 const rib=bones.rib,shoulder=offset(rib,.199*d,.077,.0)
 const upper=quat(p[i+6],0,p[i+7],'XYZ')
 const lower=quat(p[i+8],0,p[i+9],'XYZ')
 const wrist=lower.clone().multiply(quat(p[i+10],.09*d,-.064*d))
 if(reach){
  const {goal,pole,angle,weight}=reach
  const end=vec(0,-.305,0).applyQuaternion(upper).add(shoulder).add(vec(0,-.263,0).applyQuaternion(lower))
  const target=end.lerp(goal,weight)
  const elbow=vec(0,-.305,0).applyQuaternion(upper).add(shoulder).sub(target.clone().lerp(shoulder,.5)).normalize()
  const hand=solvePair(k+'Arm',k+'Fore',shoulder,target,elbow.lerp(pole,weight),.305,.263,vec(1,0,0))
  setJoint(k+'Hand',hand,wrist.slerp(angle,weight))
 }else{
  const arm=setJoint(k+'Arm',shoulder,upper)
  const fore=place(k+'Fore',arm,lower)
  place(k+'Hand',fore,wrist)
 }
 const hand=bones[k+'Hand']
 place(k+'Fingers',hand,hand.quaternion.clone().multiply(quat(0,0,-.69*d*p[i+11])))
}
function leg(p,d,k,i,clinging=false){
 const base=offset(bones.hips,d*.095,0,0)
 const az=p[i+5]
 // Lead the climb with the knee. Keep the bend above the stone lip
 // when hip and boot pass through the same height.
 const f=climb?climbPhase():0
 const kneeLift=d>0?.83*timed(f,.342,.513)*timed(f,.662,.547):0
 const flare=d<0?-1.32*timed(f,.651,.739)*timed(f,.842,.759):0
 const foot=solvePair(k+'Thigh',k+'Calf',base,vec(p[i],p[i+1],p[i+2]),
  vec(p[i+3]*4+flare,kneeLift,1),.441,.43,vec(cos(az*.72),0,-sin(az*.72)))
 const flex=clinging?0:clamp(p[i+4],0,.72)*ease((.073-(p[i+1]-soleHeight(p[i+4])))/.062)
 const boot=setJoint(k+'Boot',foot,quat(p[i+4],az,0))
 place(k+'Toe',boot,quat(p[i+4]-flex,az,0))
}
function footSpace(p){
 // Lower the pelvis when a long stride or a slope needs more extension.
 const q=quat(p[3],p[4],p[5])
 for(const [d,k,i] of sides){
  const delta=vec(.095*d,0,0).applyQuaternion(q)
  const dy=Math.sqrt(max(0,.867**2-(p[i]-p[0]-delta.x)**2-(p[i+2]-p[2]-delta.z)**2))
  p[1]=min(p[1],p[i+1]+dy-delta.y)
 }
}
function applyPose(p){
 spine(p)
 if(ridge)sunspire.deploy()
 for(let [d,k,i] of sides){
  const grip=glide?sunspire.handle(d):rig.mode==='climb'||rig.wall?wallGrip(d):rig.mode==='swing'||rig.approachRope?ropeGrip(d):null
  leg(p,d,k,i,!!grip)
  arm(p,d,k,i,grip)
 }
 if(rig.rollVisual<1)performRoll(rig.rollVisual,rig.fadeRoll)
}
const lag=(a,b,rate,dt)=>mix(a,b,1-Math.exp(-rate*dt))
const timed=(x,a,b)=>ease((x-a)/(b-a))
function enterMotion(mode,duration){
 const r=rig
 r.mode=mode;r.cross=0;r.span=duration;r.blendFrom.set(r.pose)
}
function tickPose(dt,ds=0,da=0,prevLift=0){
 // Animation never feeds back into movement or collision. The distance travelled
 // and the actual lift impulse determine cadence, flight time and compression.
 const r=rig,g=r.gait,p=r.pose,pace=hypot(ds,da)/dt
 const mode=glide?'glide':held?'swing':climb?'climb':roll?'roll':on?'ground':'fly'
 r.age+=dt;r.land+=dt
 const newMode=mode!==(r.mode||'ground')
 if(newMode){
  if(mode==='fly'){
   r.flipped=r.cycle<.41||r.cycle>.90
   r.vaulted=r.mode==='swing'
   r.stationary=pace<1
   r.air=0
   enterMotion(mode,r.vaulted?.19:.122)
  }else if(mode==='ground'){
   const dropping=r.mode==='fly'||r.mode==='glide'
   if(dropping){
    r.land=0;r.impact=clip01(-prevLift/8.3);r.cycle=r.flipped?.48:.98
    r.shake=14*r.impact
    footSound(0,r.impact,true)
   }
   enterMotion(mode,dropping?.15:.1)
  }else if(mode==='roll'){
   r.cycle=.85
   enterMotion(mode,.11)
  }else enterMotion(mode,mode==='swing'?.155:.15)
 }else r.mode=mode
 // An early jump can cancel the roll collision state before the shoulders
 // have finished turning. Complete that rotation underneath the new clip.
 if(mode==='roll'){r.rollVisual=1-roll/.66;r.fadeRoll=1}
 else if(r.rollVisual<1){
  if(r.rollVisual>.52)r.rollVisual=min(1,r.rollVisual+dt/.49)
  else if((r.fadeRoll-=dt*8)<=0)r.rollVisual=1
 }
 const prior=r.speed,activity=mode==='ground'||mode==='fly'
 r.speed=lag(prior,activity?pace:mode==='roll'?6.3:0,23,dt)
 const target=clip01(r.speed/6.55)
 r.brake=lag(r.brake,activity?clamp((pace-prior)*.103,-.16,.21):0,14,dt)
 const yawing=deltaAngle(heading-r.heading)
 r.heading+=yawing*(1-Math.exp(-dt*(mode==='ground'?28:34)))
 r.lean=lag(r.lean,activity?clamp(yawing*1.43,-.31,.31)*target:0,10,dt)
 r.aim=lag(r.aim,activity?clamp(-yawing*1.86,-.7,.7):0,17,dt)
 r.wind=lag(r.wind,mode==='glide'?1:mode==='swing'?.91:mode==='roll'?.18:target,7.6,dt)
 r.sway=lag(r.sway,-r.lean*2.7+.31*sin(tau*r.cycle)*target,13,dt)
 if(mode==='swing'&&newMode)r.catchPose=r.approachRope?.reach||0
 r.approachRope=null
 if((mode==='ground'||mode==='fly')&&speed>.01){
  const rope=vines.find(o=>o.a-s>.22&&o.a-s<4.87)
  if(rope)r.approachRope={rope,reach:timed(rope.a-s,1.53,.243),follow:timed(rope.a-s,4.77,1.54)}
 }
 r.wall=null
 if((mode==='ground'||mode==='fly')&&speed>.6){
  const d=rises.find(edge=>edge-s<1.34&&edge-s>.308)
  // Predict the height at contact using the actual jump arc.
  const untilEdge=d?(d-s-.31)/speed:0
  if(d&&(mode==='ground'||h+lift*untilEdge-11*untilEdge**2<altitude(d)-.09)){
   r.wall={edge:d,top:altitude(d),pre:timed(d-s,1.37,.525)}
   // Square up to the ledge even when approaching on a diagonal.
   r.heading+=deltaAngle(-r.heading)*r.wall.pre*(1-Math.exp(-dt*99))
  }
 }
 if(mode==='ground'&&pace>.09&&prior<.039&&!newMode){
  r.firstStep={time:r.age,from:p.slice(),travel:0}
  r.cycle=.18
 }
 if(r.stop&&hypot(...steering())>.16){
  r.firstStep={time:r.age,from:p.slice(),travel:0};r.stop=null;r.cycle=.18
 }
 if(mode!=='ground'||r.firstStep&&r.age-r.firstStep.time>.216)r.firstStep=null
 const lastCycle=r.cycle
 if(mode==='ground'){
  const v=pace>1.3?pace:max(pace,r.speed)
  r.cycle=(r.cycle+hypot(ds,da)/strideLength(v))%1
  if(v>.35&&r.land>.15&&F(lastCycle*2)!==F(r.cycle*2))
   footSound(r.cycle<.5?1:-1,target,false)
 }
 r.drive=lag(r.drive,clip01(r.speed/.88),22,dt)
 if(mode==='ground'&&!newMode&&prior>.58&&pace<prior*.72&&!r.stop){
  const input=steering()
  if(hypot(...input)<.08)startStop(r,p,ds,da)
 }
 if(r.stop&&(mode!=='ground'||pace>r.stop.initial+.11||r.age-r.stop.time>.38))r.stop=null
 locomotion(g,r.speed,r.cycle,r.age)
 p.set(g)
 if(mode==='ground'){
  const impact=r.impact*timed(r.land,0,.078)*timed(r.land,.329,.078)
  p[1]-=.157*impact
  p[3]+=r.brake*.45+.124*impact
  p[6]+=r.brake+.246*impact
  p[8]+=r.lean
  p[0]-=r.lean*.35
  p[9]+=.18*impact+.36*r.brake
  p[10]+=r.aim
  p[11]+=r.lean*.4
  for(let [d,k,i] of sides){
   p[i+7]+=d*.185*impact
   p[i+6]+=.19*impact
  }
 }else if(mode==='fly'){
  r.air+=dt
  const f=clip01(.5-lift/17.4)
  sample(p,r.stationary?clips.hop:clips.leap,f,false)
  if(r.flipped)mirror(p)
  p[8]+=r.lean*.64;p[10]+=r.aim;p[11]+=r.lean*.36
  if(r.vaulted){
   // The hands open and follow through after letting go.
   for(let [d,k,i] of sides){
    let pull=timed(r.air,.41,.09)
    p[i+6]-=.84*pull;p[i+7]+=.39*d*pull
   }
  }
  const anticipate=timed(f,.75,1)
  if(anticipate){
   sample(flight,clips.run,(r.flipped?.5:0)+f*.16+.818)
   morph(p,flight,anticipate*.6*target)
  }
 }else if(mode==='glide')sunspire.pose(p)
 else if(mode==='swing')swingPose(p)
 else if(mode==='climb')wallPose(p)
 else rollPose(p)
 if(r.cross<1){
  r.cross=min(1,r.cross+dt/r.span)
  morph(p,r.blendFrom,1-ease(r.cross))
 }
 if(mode==='fly'&&r.wall){
  // Brace with both forearms and let the feet trail before a jumping grab.
  const reach=r.wall.pre
  p[2]-=.115*reach
  p[6]=mix(p[6],.248,reach)
  for(const [d,k,i] of sides){
   p[i+2]=mix(p[i+2],min(p[i+2],-.12),reach)
   p[i+3]+=d*.321*reach
  }
 }
 if(mode==='ground'){
  if(r.approachRope){
   const f=r.approachRope.reach
   p[1]-=.07*f;p[2]-=.073*f;p[9]=mix(p[9],-.18,f)
   p[6]=mix(p[6],.109,f)
  }
  if(r.firstStep)pushOff(p,hypot(ds,da))
  if(r.stop)brakeStep(p)
  plantFeet(p)
  if(r.wall){
   const w=r.wall.pre
   p[2]-=.093*w
   p[6]=mix(p[6],.135,w);p[9]=mix(p[9],-.144,w)
   for(const [d,k,i] of sides){
    p[i+2]=min(p[i+2],r.wall.edge-s-.258)
    p[i+3]+=d*.081*w
   }
  }
  slopeFeet(p)
  footSpace(p)
 }else for(const pin of r.pins)pin.down=false
 // Damped load on the shoulder straps. A landing excites the spring once.
 r.shake+=(-249*r.bounce-21*r.shake+target*132*sin(2*tau*r.cycle-.4)+6*sin(2*r.age))*dt
 r.bounce=clamp(r.bounce+r.shake*dt,-1.25,1.25)
 const close=r.age-r.blink
 eyeClose.value=timed(close,0,.061)*timed(close,.168,.084)
 const watching=state==='intro'?timed(r.age,.18,.54)*timed(r.age,3.46,2.65):0
 const scan=.00126*Math.tanh(4*sin(r.age*1.83))+.00044*sin(3*r.age)
 gaze.value.set(lag(gaze.value.x,clamp(.00303*watching+scan-r.aim*.003,-.004,.004),23,dt),
  lag(gaze.value.y,.00127*watching-.00066*r.drive+.00034*sin(r.age*2.66),21,dt))
 if(close>.18)r.blink+= [3.48,4.12,2.75,.37,5.8,3.34,4.62][r.blinkIndex++%7]
}
function groundLevel(x,z){
 const floor=altitude(z)
 if(bridges.some(([l,u])=>z>=l&&z<=u))return floor+.008
 return floor+.018*sin(3*x+z)*cos(3*z)
}
function slopeFeet(p){
 const cs=cos(rig.heading),sn=sin(rig.heading)
 for(let [d,k,i] of sides){
  const x=a-cs*p[i]+sn*p[i+2],z=s+sn*p[i]+cs*p[i+2]
  const level=groundLevel(x,z),dy=level-h
  if(abs(dy)>.2)continue
  const slope=clamp((level-groundLevel(x+.13*sn,z+.13*cs))/.13,-.21,.21)
  const w=timed(p[i+1]-soleHeight(p[i+4]),.23,.018)
  p[i+1]+=dy*w
  p[i+4]+=slope*w
 }
}
// While hanging, each hand has its own point along the visible rope. The
// legs trail on the downswing, then reach forward for the release.
const gripHeight=1.612
function swingPose(p){
 const arc=sin(phase),kick=timed(phase,-.89,1.03),load=cos(phase)
 const pull=.039*load+.038*kick
 p.set([-.02,.613+pull,-.272+.135*arc,.10-.34*arc,.077,.036,
  -.02-.29*arc,.05+.061*load,-.08,.08*load-.13,-.064,.04])
 for(let [d,k,i] of sides){
  const lead=d<0?1:0
  p.set([d*(.14+.046*kick),p[1]-.59+.29*kick+.128*lead,-.72+.89*kick+.19*lead,
   d*.081,1.04-.77*kick-.16*lead,.12*d,
   -1.86-.18*d,d*.48,-2.84,-d*.25,0,.95],i)
 }
}
function ropeEnd(){
 // Carry the grip through the catch. Both the hand solver and the visible
 // cord use this point, including when arriving from one side of the trail.
 const f=held?timed(caught,.157,0):1
 const dz=.392*f
 return vec(a+dz*sin(rig.heading),h+gripHeight+.116*f,-s-dz*cos(rig.heading))
}
function ropeGrip(d){
 const rope=held||rig.approachRope.rope,grip=ropeEnd()
 const cord=rope.g.position.clone().sub(grip).applyAxisAngle(up,-turn.rotation.y).normalize()
 const angle=quat(-2.46-d*.12,0,-.14*d,'XYZ')
 const palm=grip.sub(turn.position).applyAxisAngle(up,-turn.rotation.y)
 palm.x+=.038*d;palm.addScaledVector(cord,.069*d)
 const goal=palm.sub(vec(-.015*d,-.084,0).applyQuaternion(angle))
 const weight=held?mix(rig.catchPose||0,1,timed(caught,.016,.139)):rig.approachRope.reach
 return {goal,angle,pole:vec(.79*d,-.82,.6),weight}
}
// Shape-preserving Hermite keys. Used to constrain the climb to the exact
// lip of the current wall and to time the crouch beneath low obstacles.
function curve(x,keys){
 let i=0
 while(i<keys.length-4&&x>keys[i+2])i+=2
 const a=keys[i],b=keys[i+2],u=clip01((x-a)/(b-a))
 function slope(j){
  if(j<=0||j>=keys.length-2)return 0
  let l=(keys[j+1]-keys[j-1])/(keys[j]-keys[j-2]),r=(keys[j+3]-keys[j+1])/(keys[j+2]-keys[j])
  return l*r<=0?0:2*l*r/(l+r)
 }
 return mix(keys[i+1],keys[i+3],ease(u))+(b-a)*u*(1-u)*((1-u)*slope(i)-u*slope(i+2))
}
// A jumping catch starts higher up the pull. Sample that part of the
// animation immediately while the gameplay timer keeps its original length.
function climbPhase(){
 const phase=climb.time/.74
 const rise=clamp(climb.h-(climb.top-1.65),0,1.55)
 const entry=curve(rise,[0,0,.17,.203,.63,.438,.88,.514,1.55,.556])
 return mix(entry,1,phase)
}
function wallPose(p){
 const f=climbPhase(),top=climb.top-h,edge=climb.edge-s
 const load=sin(PI*f),push=timed(f,.36,.77)
 const y=curve(f,[0,-.73,.2,-.55,.44,-.105,.6,.205,.72,.316,.87,.59,1,.943])
 const z=curve(f,[0,-.35,.28,-.397,.53,-.28,.7,-.072,.84,.306,1,.65])
 const angle=curve(f,[0,.15,.24,.315,.49,.96,.69,1.14,.87,.84,1,.16])
 p.set([-.044*load,top+y,edge+z,angle*.61,.045*load,-.028*load,
  angle,.12*load,-.11*load,.12+.62*load,.16*load,.055*load])
 for(let [d,k,i] of sides){
  const lead=d===1
  let ay=lead?
   curve(f,[0,-1.55,.24,-1.02,.37,-.61,.479,-.151,.515,.075,.57,.137,.603,.13,.7,.098,.91,.096,1,.104]):
   curve(f,[0,-1.34,.29,-1.228,.45,-.83,.66,-.512,.75,-.302,.814,.032,.88,.173,1,.36])
  let az=lead?
   curve(f,[0,-.35,.22,-.249,.35,-.291,.49,-.309,.51,-.255,.66,.149,.78,.435,1,.763]):
   curve(f,[0,-.55,.31,-.38,.45,-.54,.69,-.313,.776,-.315,.833,-.271,.941,.115,1,.2])
  p.set([d*(.118+.117*load),top+ay,edge+az,d*(.042+.35*load*(1-push)+(lead?0:.38*timed(f,.49,.625)*timed(f,.86,.754))),
   lead?.42*load*(1-push):.34+.58*push,.071*d, lead?.87:.18,d*.17,lead?-.41:-1.71,d*.06,0,.06],i)
 }
}
function wallGrip(d){
 const ledge=rig.wall||climb
 const f=climb?climbPhase():0
 const angle=quat(-1.55,0,.028*d)
 const goal=vec(.24*d,ledge.top-h+.079+(rig.wall?.216*rig.wall.pre*(1-rig.wall.pre):0),ledge.edge-s-.014+.010*d)
 return {goal,pole:vec(.86*d,-.742,-.57),angle,weight:rig.wall?rig.wall.pre:timed(f,.867-.053*d,.62-.05*d)}
}
// Tucked shoulder roll. Keyed in unwrapped angles to preserve a complete
// revolution. Blend the first and last step into the player's own stride.
function rollPose(p){
 const f=1-roll/.66
 sample(p,clips.run,(f*.78+.11)%1)
 if(f>.76)morph(p,stance,.22*timed(f,.85,1)*(1-rig.drive))
}
function tuck(f){
 const w=timed(f,0,.18)*timed(f,1,.822)
 const pitch=curve(f,[0,.1,.134,.47,.24,.862,.348,1.509,.43,2.35,.532,3.36,
  .62,4.34,.715,5.29,.838,6.057,.94,6.465,1,6.45])
 const fold=timed(f,.056,.344)*timed(f,.973,.743)
 const twist=sin(PI*f)
 const chest=pitch+.245+.63*fold
 const neck=chest-.12+.873*fold
 const p=rig.pose.slice()
 const bend=timed(f,.09,.275)*timed(f,.99,.806)
 p.set([-.064*sin(f*tau),.53,-.16*sin(f*tau),pitch,.17*twist,.099*twist,
  chest,.23*twist,.29*twist,neck,-.115*twist,.227*twist])
 spine(p,fold)
 const root=bones.hips
 let low=2
 function check(b,x,y,z,r){low=min(low,offset(b,x,y,z).y-r)}
 for(let [d,k,i] of sides){
  let thigh=pitch-curve(f,[0,.26,.14,1.53,.28,2.11,.43,2.19,.53,2.37,.73,2.08,.83,1.944,.935,1.159,1,.57])
  let knee=curve(f,[0,1.22,.13,1.84,.27,2.25,.51,2.39,.76,2.31,.907,1.98,1,1.214])
  thigh+=d*(.41-.345*bend)
  knee+=d*.105
  const shin=thigh+knee
  const tilt=shin-.25+.315*bend
  const hip=setJoint(k+'Thigh',offset(root,.095*d,0,0),quat(thigh,0,d*(.046+.136*bend),'XYZ'))
  const kneeJoint=place(k+'Calf',hip,quat(shin,0,-.119*d,'XYZ'))
  const foot=place(k+'Boot',kneeJoint,quat(tilt,.048*d,0))
  place(k+'Toe',foot,foot.quaternion)
  const bicep=chest-curve(f,[0,.07,.137,.85,.25,1.54,.39,2.26,.57,1.48,.74,1.39,.89,1.066,1,.19])
  p[i+6]=bicep+.21*d
  p[i+7]=d*(.315+.165*fold)
  p[i+8]=bicep-(.98-.64*timed(f,.074,.27)*timed(f,.477,.29))-.25*d
  p[i+9]=-d*.16;p[i+10]=0;p[i+11]=fold*.27
  arm(p,d,k,i)
  check(foot,0,-.08,.165,.011);check(foot,0,-.073,-.067,.018);check(foot,0,.02,0,.056)
  check(kneeJoint,0,0,0,.079);check(bones[k+'Arm'],0,0,0,.096)
  check(bones[k+'Fore'],0,0,0,.066);check(bones[k+'Hand'],0,-.084,0,.054)
 }
 // Sample the brim and rounded lower rim of the pack as the back rolls through.
 for(let i=0;i<12;i++)check(bones.head,.164*sin(tau*i/12),.093-.017*cos(tau*i/12),.18*cos(tau*i/12),.006)
 for(let d of [-1,1])check(bones.pack,d*.141,-.297,-.136*bones.pack.scale.z,.031)
 check(root,0,0,0,.136);check(bones.mid,0,0,0,.157)
 check(bones.head,0,.094,-.017,.101);check(bones.head,0,.137,.048,.072)
 check(bones.pack,0,.052,-.055,.105);check(bones.pack,0,-.199,-.049,.104)
 // Ground the shoulder/head/pack on contact, then rise on the leading foot.
 const dy=.006-low
 for(let b of Object.values(bones))b.position.y+=dy
 return w
}
const snapshots={}
function performRoll(f,weight=1){
 for(let [k,b] of Object.entries(bones)){
  const snap=snapshots[k]??={position:vec(),quaternion:quat()}
  snap.position.copy(b.position);snap.quaternion.copy(b.quaternion)
 }
 const w=tuck(f)*weight
 for(let [k,b] of Object.entries(bones)){
  b.position.lerp(snapshots[k].position,1-w)
  b.quaternion.slerp(snapshots[k].quaternion,1-w)
 }
 bones.pack.scale.z=mix(1,bones.pack.scale.z,w)
}
// Layer a low impact and a filtered brush of dirt at each heel strike.
// The bridge uses a short hollow knock instead of the soil transient.
function footSound(foot,energy,landing){
 bootTrail.add(foot,energy,landing)
 const sc=soundscape
 if(!sc||muted||state!=='play'||(!landing&&t<sc.nextFoot))return
 sc.nextFoot=t+(landing?.14:.105)
 const wood=bridges.some(([l,u])=>s>l&&s<u)
 const amount=(.49+.51*energy)*(landing?1.72:1)
 const delay=.01*Math.random(),n=audio.currentTime+delay,span=landing?.154:.098
 chime((wood?166:119)+foot*5+Math.random()*9,wood?75:46,span,.042*amount,delay,-foot*.16,'sine')
 const step=audio.createBufferSource(),vol=audio.createGain(),filter=audio.createBiquadFilter()
 step.buffer=sc.noise
 filter.type='bandpass';filter.frequency.value=(wood?510:910)+Math.random()*390;filter.Q.value=wood?1.68:.68
 vol.gain.setValueAtTime(.0001,n)
 vol.gain.linearRampToValueAtTime(.078*amount,n+.009)
 vol.gain.exponentialRampToValueAtTime(.0001,n+span)
 step.connect(filter).connect(vol).connect(sc.master)
 step.start(n,Math.random()*2);step.stop(n+span+.015)
}
function moveActor(){
 if(temple){
  const d=vents.find(d=>abs(d-s)<3.18)
  emberHeat.value=d?ventState(d).heat*timed(abs(d-s),3.18,.53)*(.89+.11*sin(28*t)):0
 }
 turn.position.set(a,h-(rig.hit?.drop||0),-s)
 turn.rotation.y=PI-rig.heading
 applyPose(rig.pose)
 if(!moveActor.cloth)moveActor.cloth=scarfTail()
 moveActor.cloth()
 const y=altitude(s)
 contact.visible=!held&&!climb&&h>=y-.05&&!gaps.some(([l,u,k])=>s>l&&s<u&&k!=='bridge')
 contact.position.set(a,y+.037,-s)
 contact.material.opacity=clamp(.85-(h-y)*.37,.13,.85)
 for(let [d,k] of sides){
  let blob=soles[k]
  if(!blob){
   blob=soles[k]=mesh(scene,flat,radial(0x100902,.64),0,0,0,.284,.47)
   blob.castShadow=blob.receiveShadow=false
   blob.rotation.order='YXZ';blob.rotation.x=-PI/2
  }
  const pt=offset(bones[k+'Boot'],0,-.064,.044).applyQuaternion(turn.quaternion).add(turn.position)
  let level=groundLevel(pt.x,-pt.z)
  blob.position.set(pt.x,level+.026,pt.z)
  blob.rotation.y=turn.rotation.y
  blob.visible=contact.visible&&pt.y-level<.34&&pt.y-level>-.08
  blob.material.opacity=.76*timed(pt.y-level,.33,.034)
 }
}
const soles={}
function startStop(r,p,ds,da){
 const pose=p.slice()
 const weight=(i)=>p[i+1]-soleHeight(p[i+4])+.15*abs(p[i+2])
 const first=weight(12)>weight(24)?12:24
 r.stop={time:r.age,pose,first,initial:r.speed,x:a-da,z:-s+ds,yaw:PI-r.heading}
}
function brakeStep(p){
 // A short settling step with the free leg, then release the supporting
 // heel. This prevents both feet sliding back to the idle pose together.
 const st=rig.stop,dt=rig.age-st.time
 const cs=cos(st.yaw),sn=sin(st.yaw),c=cos(PI-rig.heading),sine=sin(PI-rig.heading)
 const upper=timed(dt,0,.335),energy=clip01(st.initial/3.38)
 for(const [d,k,i] of sides){
  const lead=i===st.first
  const u=lead?timed(dt,0,.203):timed(dt,.112,.335)
  const x=st.x+cs*st.pose[i]+sn*st.pose[i+2]-a
  const z=st.z-sn*st.pose[i]+cs*st.pose[i+2]+s
  const fromX=clamp(c*x-sine*z,-.39,.39)
  const fromZ=clamp(sine*x+c*z,-.52,.43)
  p[i]=mix(fromX,stance[i],u)
  p[i+2]=mix(fromZ,stance[i+2],u)
  p[i+4]=mix(st.pose[i+4],stance[i+4],u)
  p[i+5]=mix(st.pose[i+5],stance[i+5],u)
  p[i+1]=max(soleHeight(p[i+4]),mix(st.pose[i+1],stance[i+1],u))
  p[i+1]+=sin(PI*u)*(lead?.08:.056)*energy
  for(let j=i+6;j<i+12;j++)p[j]=mix(st.pose[j],stance[j],upper)
 }
 p[1]=mix(st.pose[1],stance[1],upper)-.048*energy*sin(PI*upper)
 p[6]=mix(st.pose[6],stance[6],upper)-.089*energy*sin(PI*upper)
}
function plantFeet(p){
 const yaw=PI-rig.heading,cs=cos(yaw),sn=sin(yaw)
 for(const [d,k,i] of sides){
  const pin=rig.pins[d===1?0:1]
  const tilt=p[i+4],air=p[i+1]-soleHeight(tilt)
  const localPhase=(rig.cycle+(d>0?0:.5))%1
  const release=mix(.614,.339,timed(rig.speed,1.54,3.2))
  const passing=!rig.stop&&rig.speed>.14&&localPhase>release&&localPhase<.91
  if(air>.11||tilt>.99||passing){pin.down=false;continue}
  // Lock a point under the forefoot, allowing the heel to lift and swivel.
  const offset=.13*cos(tilt)-.05*sin(tilt)
  const angle=yaw+p[i+5]
  if(!pin.down){
   if(air>.009||abs(tilt)>.38)continue
   pin.x=a+cs*p[i]+sn*p[i+2]+sin(angle)*offset
   pin.z=-s-sn*p[i]+cs*p[i+2]+cos(angle)*offset
   pin.angle=angle;pin.down=true;pin.twist=0
  }
  const w=timed(air,.11,.007)*timed(tilt,.99,.51)
  const rotation=angle+clamp(deltaAngle(pin.angle-angle),-.32,.32)*w
  const x=pin.x-a-sin(rotation)*offset,z=pin.z+s-cos(rotation)*offset
  let dx=cs*x-sn*z-p[i],dz=sn*x+cs*z-p[i+2]
  const len=hypot(dx,dz)
  // Pivot on the ball of the foot for a sharp change of direction. Release
  // the heel and transfer weight if the leg would cross the body.
  const turn=abs(deltaAngle(pin.angle-angle))
  const pivot=max(timed(turn,.235,1.19),timed(.041-d*(p[i]+dx),.015,.128)*timed(turn,.08,.34))
  pin.twist=max(pin.twist,pivot)
  p[i+1]+=.087*pin.twist*w
  const limit=.062+.163*timed(turn,.035,.35)
  const adjust=w*(1-.62*pin.twist)*min(1,limit/max(.001,len))
  p[i+5]+=deltaAngle(rotation-angle)
  p[i]=d*max(.036,d*(p[i]+dx*adjust))
  p[i+2]+=dz*adjust
 }
}

function pushOff(p,distance){
 const step=rig.firstStep
 const dt=rig.age-step.time
 step.travel+=distance
 const power=clip01(rig.speed/3.25),weight=timed(dt,.004,.148)
 const x=p[1]
 for(const [d,k,i] of sides){
  const u=d>0?timed(dt,.043,.182):timed(dt,0,.163)
  const lift=d>0?.016:.105
  const height=mix(step.from[i+1],p[i+1],u)+lift*sin(PI*u)*power
  const z=step.from[i+2]-(d>0?min(.492,step.travel):0)
  p[i+2]=mix(z,p[i+2],u)
  p[i+4]=mix(step.from[i+4],p[i+4],d>0?timed(dt,.029,.129):u)
  p[i]=mix(step.from[i],p[i],u)
  p[i+1]=max(height,soleHeight(p[i+4]))
  const extension=Math.sqrt(max(.01,.858**2-p[i+2]**2-(p[i]-.095*d)**2))
  p[i+1]=max(p[i+1],x-extension)
  for(let j=i+6;j<i+12;j++)p[j]=mix(step.from[j],p[j],weight)
 }
 p[6]+=power*.114*sin(PI*weight)
}

// Recovery is visual only. The world, checkpoint and heart counter keep the
// same pause interval, even if the explorer was airborne when hit.
function beginRecovery(){
 rig.hit={fall:h<altitude(s)-.72,pose:rig.pose.slice(),time:0,drop:0,side:cos(t*1.6)>0?1:-1}
 rig.wall=rig.approachRope=null;rig.mode='recovery'
}
function recoverPose(dt){
 const r=rig,hit=r.hit,p=r.pose,side=hit.side
 hit.time+=dt;r.age+=dt
 const f=hit.time,shock=timed(f,0,.11)*timed(f,.52,.134)
 r.rollVisual=min(1,r.rollVisual+dt/.39)
 r.wind=lag(r.wind,0,6,dt)
 r.bounce=.77*sin(28*f)*Math.exp(-5.6*f)
 r.sway=.57*side*shock
 eyeClose.value=timed(f,0,.046)*timed(f,.268,.126)
 p.set(hit.pose)
 if(hit.fall){
  // Carry the last fraction of the fall past the ledge instead of stopping
  // the body in midair. Hands separate in a short balance reflex.
  const reach=timed(f,0,.275)
  hit.drop=min(4.45,clamp(-lift*.5,1.35,4)*f+5.6*f*f)
  p[6]+=reach*(-.25+.19*sin(f*9))
  p[8]+=reach*.17*side;p[10]-=side*reach*.262;p[9]+=.32*reach
  for(const [d,k,i] of sides){
   p[i+6]=mix(p[i+6],-.95+d*side*.6,reach)
   p[i+7]=mix(p[i+7],1.18*d,reach)
   p[i+8]=mix(p[i+8],-1.226,reach)
   p[i+9]=mix(p[i+9],.8*d,reach)
   p[i+11]*=1-reach
   p[i+2]+=.22*reach*d*side
  }
 }else{
  const settle=timed(f,.083,.394),weight=timed(f,0,.184)
  atEase(stance,r.age)
  morph(p,stance,weight)
  p[0]+=.072*side*shock;p[1]-=.226*weight-.087*settle
  p[2]-=.143*weight-.054*settle
  p[3]+=.23*settle;p[6]+=-.24*shock+.426*settle
  p[7]+=.36*side*weight;p[8]+=.136*side*weight
  p[9]+=-.14*shock+.43*settle;p[10]+=.32*side*weight
  for(const [d,k,i] of sides){
   const lead=d===side
   p[i+2]-=lead?.26*weight:0
   p[i+4]*=1-weight
   p[i+6]+=(lead?-.48:.163)*weight
   p[i+7]+=d*(.37*shock+.15*settle)
   p[i+8]+=(lead?-1.09:-.81)*weight
   p[i+9]-=d*.35*settle
   p[i+11]+=.48*weight
  }
  slopeFeet(p);footSpace(p)
 }
}
