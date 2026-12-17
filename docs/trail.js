'use strict'
const book=practice?null:readBook(),record=book?.[chapter],keys=new Set()
let a=0,s=0,h=0,lat=0,speed=0,lift=0,heading=0,roll=0,climb=null,jumpTime=0,grace=0,boost=0,caught=0,rollDir=0
let checkpoint=0,score=0,last=0,elapsed=0,intro=0,notice=0,freeze=0,started=false,yaw=0,pitch=0,focus=vec(),base=0,stick=[0,0]
let padId=null,drag=null,pinch=null,inspect=0,closeUp=0,tap=null
// Keep input preferences separate from checkpoints and level progress.
const controlsKey='relic-run.controls.1'
const touchControls=matchMedia('(pointer:coarse), (max-width:720px)')
const rollObstacles=[...bars,...pendulums].sort((a,b)=>a-b)
const rollKeys=['E','R','F','J','K','X','Z','Shift']
const rollSpeed=7.7
for(const key of rollKeys)$('rollKey').add(new Option(key,key))
// Only these short obstacle-to-gap combinations need assisted takeoff timing.
const rollExits=jumps.filter(([edge])=>rollObstacles.some(d=>d<edge&&edge-d<=5))
let rollKey='E',autoRoll=false,rollPending=false,jumpEdge=0
try{
 const config=JSON.parse(localStorage.getItem(controlsKey))
 if(rollKeys.includes(config?.rollKey))rollKey=config.rollKey
 autoRoll=config?.autoRoll===true
}catch{}
$('rollKey').value=rollKey
$('autoRoll').checked=autoRoll
function showControls(){
 textAt('rollKeyHint',rollKey)
 textAt('rollLabel',autoRoll?'Auto-roll on':'Roll')
 const rollHint=rollKey==='Shift'?'Shift':rollKey+' or Shift'
 textAt('detail',touchControls.matches?
  'Move the stick gently to walk or farther to run. Tap Jump or Roll. Drag to look, pinch to zoom while still, and double-tap to reset.':
  'Move with WASD or arrows. Hold C to walk. Press Space to jump and '+rollHint+' to roll. Drag to look, scroll to zoom while still, and press Q to reset.')
}
function changeControls(){
 rollKey=$('rollKey').value
 autoRoll=$('autoRoll').checked
 showControls()
 try{localStorage.setItem(controlsKey,JSON.stringify({rollKey,autoRoll}))}catch{}
}
$('rollKey').onchange=$('autoRoll').onchange=changeControls
showControls()
function textAt(id,value){if($(id).textContent!==value)$(id).textContent=value}
if(!practice){
 $('chapter').textContent=['01   /   The expedition','02   /   River passage','03   /   The hidden valley','04   /   The caldera','05   /   Beyond the clouds','06   /   The reef', '07   /   The ice fields', '08   /   The final ascent'][rank]
 $('quest').textContent=['Recover the emerald at the ruins','Find the river shrine','Retrieve the moonstone','Claim the heart of the volcano','Glide to the temple of the sun','Find the pearl beyond the reef', 'Fly to the iceheart', 'Recover the crown before nightfall'][rank]
 if(expert){
  textAt('chapter','Expert   /   '+$('chapter').textContent)
  textAt('quest','Beat '+raceTime(par)+' with all three hearts')
  $('stats').insertAdjacentHTML('beforeend','<div id="trial"><b>Expert</b><span id="clock"></span><span id="target"></span></div>')
  textAt('target',' / '+raceTime(par))
  if(!ridge)$('label').insertAdjacentHTML('beforebegin','<div id="earnedStars" role="img" hidden><b>★</b><b>★</b><b>★</b></div>')
  const tag=document.querySelector('#panel article small')
  tag.textContent='EXPERT  /  '+titles[rank]
 }
 $('of').textContent='/ '+tokens.length
 for(let i=0;i<3;i++)$('hearts').insertAdjacentHTML('beforeend','<svg viewBox="0 0 24 24"><path d="M12 21C-9 8 6-2 12 6C18-2 33 8 12 21Z"/><path d="M4 10Q4 6 8 6" stroke="white"/></svg>')
}
function stats(){
 if(practice)return
 for(let i=0;i<3;i++)$('hearts').children[i].classList.toggle('empty',i>=life)
 score=tokens.filter(c=>c.got).length;textAt('count',score.toString())
}
function toast(msg,delay=1.7){textAt('toast',msg);notice=delay}
function persist(){
 if(practice)return false
 record.trail={checkpoint,life,got:tokens.map(c=>c.got)}
 if(expert)record.trail.elapsed=elapsed
 return writeBook(book)
}
function neutral(){
 keys.clear();jumpTime=jumpEdge=0;rollPending=false;stick=[0,0];padId=null;drag=pinch=tap=null;$('nub').style.transform=''
}
function spawn(){
 bootTrail.reset()
 s=flags[checkpoint];a=trail(s);h=altitude(s);on=true
 held=climb=glide=null;lat=speed=lift=roll=jumpTime=jumpEdge=boost=rollDir=freeze=0;rollPending=false
 yaw=pitch=heading=inspect=closeUp=0;grace=.125;rest();stats();focus.set(a,h,-s);base=h
 planks.forEach(o=>o.age=0)
}
function start(fresh=false){
 if(practice)return camp.reset(0)
 if(ridge){summit.restore();sunspire.reset()}
 neutral();checkpoint=0;life=3;elapsed=intro=0;started=false;notice=0;textAt("toast","")
 if(fresh){delete record.retried;delete record.trail;writeBook(book)}
 const r=record.trail
 if(r&&flags[r.checkpoint]!=null&&r.life>0){
  checkpoint=r.checkpoint;life=r.life
  if(expert)elapsed=r.elapsed||0
 }
 tokens.forEach((o,i)=>o.got=!!r?.got?.[i])
 spawn();$('panel').hidden=true;$('loading').hidden=true
 if(!fresh&&(!r&&!record.intro||new URLSearchParams(location.search).get('intro')==='1')){
  // A direct link can replay the close-up without replacing the saved trail.
  if(r){a=trail(0);s=0;h=0;focus.set(a,h,0);base=0}
  state='intro';$('hud').hidden=true;$('film').hidden=false
  textAt('caption',titles[rank]+'   /   '+['Dawn','Dusk','Midnight','The caldera','Sunrise','High tide', 'Northern lights', 'Totality'][rank])
  if(expert){
   textAt('caption','Expert   /   '+titles[rank])
   textAt('line','Three hearts. Lose them all and the island restarts.')
  }else textAt('line',['At dawn, Pico returned with a shard of emerald.','Pico found the second shrine across the creek.','Pico spotted a blue light behind the falls.','The firestone lies inside the volcano.','Pico found a pair of golden wings above the clouds.','Pico spotted a pearl beyond the broken bridges.', 'The iceheart shines under the northern lights.', 'The last shrine opens during the eclipse.'][rank])
 }else{state='play';$('hud').hidden=false;if(r)toast('Trail resumed')}
}
function endIntro(){
 if(state!=='intro')return
 if(record.trail){spawn();toast('Trail resumed')}
 if(new URLSearchParams(location.search).get('intro')==='1'){
  const url=new URL(location.href);url.searchParams.delete('intro');history.replaceState(null,'',url)
 }
 record.intro=true;writeBook(book);state='play';$('film').hidden=true;$('hud').hidden=false
}
const expertTips=[
 'Follow the arrows through each side gate.',
 'Jump the missing planks and land on the bridge.',
 'Line up for the next gate before rolling.',
 'Roll under the stone, then jump when the grate glows.',
 'Catch at least two rings on each flight.',
 'Catch three rings and watch for broken bridges.',
 'Slalom through every ring to land safely.',
 'Every ring counts. Weave between the final gates.'
]
let retried=false
function finishGoals(){
 return [true,score===tokens.length,life===3&&!retried&&(!expert||elapsed<=par)]
}
function trialResult(){
 const time=raceTime(elapsed)+'  ·  '+score+' / '+tokens.length+' coins'
 if(life<3||retried)return time+'\nKeep all three hearts without retrying for the time star.'
 const best=elapsed===record.fastest?'Personal best':'Best '+raceTime(record.fastest)
 return time+'\n'+best+'  ·  Par '+raceTime(par)
}
function showStars(){
 const row=$('earnedStars'),goals=finishGoals()
 row.hidden=false
 row.setAttribute('aria-label',goals.filter(Boolean).length+' of 3 stars earned')
 Array.from(row.children).forEach((star,i)=>star.classList.toggle('lit',goals[i]))
}
function panel(mode){
 state=mode;neutral();$('panel').hidden=false
 const win=mode==='won',lost=mode==='lost'
 $('rollOptions').hidden=mode!=='pause'
 $('restart').hidden=expert&&lost
 if($('earnedStars'))$('earnedStars').hidden=true
 if(win){
  textAt('label','Relic recovered')
  textAt('primary',nextStage?'Enter '+titles[rank+1]:'World map')
  const coins=score+' / '+tokens.length+' coins   ·   '+life+(life===1?' heart':' hearts')
  if(expert||ridge)showStars()
  textAt('detail',expert?trialResult():ridge?coins:'★'.repeat(finishGoals().filter(Boolean).length)+'   ·   '+coins)
 }else if(lost){
  textAt('label','Out of hearts')
  textAt('primary',expert?'Try again':'Continue at flag')
  textAt('detail',expert?'Start this island again with three hearts.':'Continue from your last flag with three hearts.')
 }else{
  textAt('label','Paused')
  textAt('primary','Resume')
  showControls()
  if(expert){
   const flight=ridge?'Collect '+(rank<6?'all but one ring':'every ring')+' per flight. ':''
   textAt('detail','Follow the arrows and jump the missing planks. '+flight+'Lose all three hearts and the island restarts.')
   textAt('rollHelp','Time star  ·  Finish in '+raceTime(par)+' with no hits or retries.'+(record.fastest?' Best '+raceTime(record.fastest):''))
  }
 }
 if(practice)camp.panel(mode)
 if(ridge){sunspire.panel(mode);if(win)summit.open()}
 $('primary').focus({preventScroll:true})
}
function primary(){
 if(state==='won'){
  if(practice)location.href=modeLink('creek.html',expertLink)
  else location.href=nextStage?modeLink(nextStage+'.html'):modeLink('./')+(expert?'#outer':'')
  return
 }
 if(state==='lost'&&expert){start(true);return}
 if(state==='lost'){life=3;record.retried=true;spawn();persist()}
 state='play';$('panel').hidden=true;last=performance.now()
}
function pause(){if(state==='play')panel('pause');else if(state==='pause')primary()}
function win(){
 if(practice){tone(420);panel('won');return}
 retried=!!record.retried;record.clear=true;record.all=record.all||score===tokens.length
 record.perfect=record.perfect||finishGoals()[2]
 if(expert&&life===3&&!retried)record.fastest=min(record.fastest||Infinity,elapsed)
 record.best=max(score,record.best||0);delete record.trail;delete record.retried;writeBook(book)
 tone(420);panel('won')
}
function hurt(reason){
 if(freeze>0||state!=='play')return
 if(practice){camp.miss(reason);return}
 life--
 if(expert){
  if(life===0){delete record.trail;delete record.retried;writeBook(book)}
  else persist()
 }
 beginRecovery();stats();tone(168,.39,43);freeze=.85;toast(reason+'  ·  −1 heart',1.55);neutral()
}
const deltaAngle=r=>Math.atan2(sin(r),cos(r))
function steering(){
 if(practice&&camp.demo)return [0,1]
 let l=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stick[0]
 let f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-stick[1]
 let m=max(1,hypot(l,f))
 return [(l*cos(yaw)+f*sin(yaw))/m,(f*cos(yaw)-l*sin(yaw))/m]
}
function plankAt(d){return planks.find(b=>d>=b.s-.25&&d<b.s+.25)}
function footing(){
 for(let [l,u,k] of gaps)if(s>l+.09&&s<u-.09){
  if(k==='bridge'&&abs(a-trail(s))<bridgeWidth/2+.03){
   let b=plankAt(s)
   if(b&&b.age<.59)return altitude(s)
  }
  return -10
 }
 for(let p of traps){
  pitState(p)
  if(p.open&&hypot(s-p.s,a-p.g.position.x)<1.16)return -10
 }
 return altitude(s)
}
function step(dt){
 if(freeze>0){
  recoverPose(dt);freeze-=dt
  if(freeze<=0){if(practice)camp.retry();else if(life===0)panel('lost');else{spawn();persist()}}
  return
 }
 if(practice&&camp.beforeStep())return
 let [l,f]=steering()
 // Keep a deliberate jump press through a roll. Cancel if the player
 // stops or turns away. No takeoff is initiated by auto-roll itself.
 if(jumpEdge){
  if(!on||f<=.12)jumpEdge=0
  else if(s>=jumpEdge-(expert?.88:1.23)){jumpTime=.17;jumpEdge=0}
 }
 if(abs(l)+abs(f)>.05||jumpTime>0||roll>0)started=true
 if(!started){tickPose(dt);return}
 elapsed+=dt
 let prevS=s,prevA=a,prevLift=lift
 jumpTime-=dt;boost-=dt;roll=max(0,roll-dt)
 if(glide){
  sunspire.fly(dt,l)
  if(freeze>0)return
 }else if(held){
  caught+=dt;phase=min(PI/2,phase+dt*2.68)
  let angle=.76*sin(phase),u=ease(caught/.19)
  s=mix(held.startS,held.s+5.15*sin(angle),u);a=mix(held.startA,trail(s),u)
  h=mix(held.startH,held.h+5.15*(1-cos(angle))+.08,u)
  speed=lat=lift=0;heading=0
  if((jumpTime>0&&phase>.22)||phase>1.32){
   speed=7.9;lift=5.4;boost=.61;held=null;jumpTime=0;tone(310,.19,660)
  }
 }else if(climb){
  climb.time+=dt
  let f=clip01(climb.time/.74)
  s=climb.start+.96*ease((f-.41)/.59)
  h=mix(climb.h,altitude(climb.start+1),ease(f*1.3))
  if(f===1){on=true;climb=null}
 }else{
  const rate=roll>0?rollSpeed:keys.has('KeyC')?1.53:6.55,gain=1-Math.exp(-dt*(on?17:6))
  if(roll>0){l=sin(rollDir);f=cos(rollDir)}
  if(boost<=0){
   speed=mix(speed,f*rate,gain);lat=mix(lat,l*rate,gain)
  }else lat=mix(lat,l*rate,gain)
  if(jumpTime>0&&grace>0&&(roll<=0||roll<.18&&rollObstacles.every(b=>abs(s-b)>.55))){
   roll=0;lift=8.7;on=false;jumpTime=grace=0;tone(210,.18,490)
  }
  if(on)grace=.115;else grace-=dt
  let ns=clamp(s+speed*dt,practice?flags[checkpoint]:-3.25,finish+1.6),route=trail(ns)-trail(s)
  a=clamp(a+lat*dt+route,trail(ns)-2.86,trail(ns)+2.86)
  s=ns
  for(let d of rises)if(s>=d-.31&&prevS<d-.31&&h<altitude(d)-.1){
   jumpEdge=0;rollPending=false;climb={start:s,h,time:0,edge:d,top:altitude(d)};heading=0;lift=speed=lat=0;on=false;tone(150,.24,280)
  }
  for(let o of vines)if(s>=o.a-.24&&s<o.a+2&&speed>1&&h>altitude(s)-.7){
   held=o;caught=0;phase=-PI/2;on=false;roll=grace=jumpTime=jumpEdge=0;rollPending=false
   Object.assign(o,{startS:s,startA:a,startH:h});tone(220,.21,380)
  }
  if(ridge&&!climb&&!held)sunspire.launch(prevS)
  if(!climb&&!held&&!glide){
   const floor=footing()
   if(on&&floor<h-.25)on=false
   if(!on){lift-=22*dt;h+=dt*lift}
   if(on||(lift<=0&&h<=floor&&h>=floor-.32)){
    on=true;lift=0;h=floor
   }
   if(on&&planks.length){
    let b=plankAt(s);if(b&&!b.age)b.age=dt
   }
   if(h<altitude(s)-.72){hurt(missingPlank(s)?'Missed the planks':ridge&&!traps.some(p=>abs(p.s-s)<2)?'Missed the ledge':gaps.some(([l,u])=>s>=l&&s<=u)?temple?'Fell into lava':'Fell into the river':'Fell into a pit');return}
   if(hypot(lat,speed)>.42)heading+=deltaAngle(Math.atan2(lat+route/dt,speed)-heading)*(1-Math.exp(-dt*19))
  }
 }
 // Test once at the leading edge. A successful pass stays safe while
 // the player starts steering toward the next opening.
 for(const [d,side] of gates){
  if(prevS<d-.32&&s>=d-.32){
   if((a-trail(s))*side<gateEdge){hurt(side<0?'Gate blocked  ·  Go left':'Gate blocked  ·  Go right');return}
   chime(494,740,.16,.035,0,side*.4)
  }
 }
 for(let b of planks)if(b.age)b.age+=dt
 if(!held&&!climb&&!glide){
  // Resolve a landing press before testing the obstacle on this very step.
  // Assisted rolls follow the path and only start with forward input.
  if(on&&!roll&&jumpTime<=0){
   if(rollPending)startRoll()
   else if(autoRoll&&f>.12&&rollObstacles.some(d=>d>=s&&d-s<=2.45))startRoll(true)
  }
  for(let d of pendulums)if(abs(d-s)<.55&&roll<=0){
   const angle=swingAngle(d),dx=a-trail(d)-3.84*sin(angle),height=5.55-3.84*cos(angle)
   if(abs(dx)<.86&&h-altitude(s)+2.24>height){hurt('Struck by a swinging stone');return}
  }
  for(let d of vents)if(abs(s-d)<.51&&h-altitude(s)<.94*ventState(d).heat-.02){
   hurt('Caught in a fire jet');return
  }
  for(let b of bars)if(abs(s-b)<.44&&roll<=0&&h-altitude(s)<1.56){hurt('Hit the log');return}
  for(let o of animals){
   let dx=(a-o.root.position.x)*(o.root.rotation.y? -1:1)
   if(abs(s-o.s)<.51&&dx>-1.65&&dx<1.19&&h-altitude(s)<.77){hurt('Crocodile bite');return}
  }
 }
 for(let o of tokens)if(!o.got&&hypot(a-o.g.position.x,s-o.s)<1.02&&abs(h+.9-o.height)<2.28){
  o.got=true;stats();tone(820)
  if(ridge)sunspire.collect(o)
 }
 if(practice){
  if(camp.progress())return
 }else{
  if(checkpoint<flags.length-1&&s>=flags[checkpoint+1]&&on){
   checkpoint++;toast(persist()?'Checkpoint saved':'Checkpoint reached');tone(520,.25,860)
  }
  if(s>=finish-1&&abs(a-trail(finish))<1.45)win()
 }
 tickPose(dt,s-prevS,a-prevA,prevLift)
}
function expertHint(msg,gap,obstacle,upcoming,signal){
 if(freeze>0)return ''
 if(glide||held||climb||jumpEdge||rollPending)return msg
 if(gap&&breaks.includes(gap)&&!upcoming&&!roll&&on){
  return gap[0]-s<=min(2.05,5.04-(gap[1]-gap[0]))?'Jump now!':'Broken bridge  ·  Jump the gap'
 }
 const door=doors.find(o=>o.d>s+.32&&o.d-s<11)
 if(!door||gap&&gap[0]<door.d||vents.some(d=>d>s&&d<door.d)||animals.some(o=>o.s>s&&o.s<door.d))return msg
 const left=door.side<0,aligned=(a-trail(s))*door.side>gateEdge+.18
 // Never tell the player to turn off the side of a narrow bridge.
 if(bridges.some(([l,r])=>s>=l&&s<r))return left?'Left after the bridge':'Right after the bridge'
 if(door.d>obstacle){
  // A close gate requires choosing the lane *before* starting the roll.
  if(!upcoming||door.d-obstacle>5.2||aligned||roll)return msg
  if(signal)return left?'←  Roll on the left':'Roll on the right  →'
  return left?'←  Left lane, then roll':'Right lane, then roll  →'
 }
 if(door.d-s>9.5)return msg
 if(aligned)return left?'Left gate  ·  Aligned':'Right gate  ·  Aligned'
 return left?'←  Go left':'Go right  →'
}
function hud(){
 if(practice)return camp.hud()
 let msg=''
 const obstacle=rollObstacles.find(d=>d>s)??Infinity
 const dist=obstacle-s,log=bars.includes(obstacle)
 const gap=jumps.find(([l])=>l>s&&l-s<5.6)
 const upcoming=dist<(log?6.8:7.7)&&(!gap||gap[0]>obstacle)&&!vents.some(d=>d>s&&d<obstacle)
 const canQueue=!on&&lift<0&&h>=altitude(s)-.05
 const signal=upcoming&&!roll&&!held&&!climb&&!freeze&&!autoRoll&&!rollPending&&dist<3.85&&(on||canQueue)
 for(const id of ['roll','rollKeyHint'])$(id).classList.toggle('ready',signal)
 if(glide)msg=touchControls.matches?'Steer with the stick':'Steer with A / D or ← →'
 else if(held)msg='Swinging  ·  Jump to release early'
 else if(climb)msg='Climbing'
 else if(rollPending)msg='Roll queued for landing'
 else if(jumpEdge)msg='Jump queued  ·  Keep moving forward'
 else if(upcoming&&!roll){
  const type=log?'Low log':'Swinging stone'
  if(autoRoll)msg=type+'  ·  Auto-roll on'
  else if(signal)msg=touchControls.matches?'Tap Roll now':'Press '+rollKey+' to roll'
  else msg=type+'  ·  Roll underneath'
 } else if(vents.some(d=>d-s<7&&d>s)){
  const d=vents.find(d=>d-s<7&&d>s),{warning,heat}=ventState(d)
  msg=d-s<=3.75&&d-s>=1.2?'Jump now!':warning||heat>.02?'Hot grate  ·  Jump over the flames':'Fire grate  ·  Cross while dark or jump'
 }
 else if(vines.some(o=>o.a-s<6&&o.a>s))msg='Run to the edge to grab the vine'
 else if(traps.some(p=>p.s-s<6&&p.s>=s-.5))msg='Opening pit  ·  Steer around the ring or jump'
 else if(gap){
  const near=gap[0]-s<=min(2.05,5.04-(gap[1]-gap[0]))
  if(gap===nextRollExit())msg=touchControls.matches?'Tap Jump for the gap':'Press Space for the gap'
  else if(on)msg=near?'Jump now!':temple?'Jump across the lava':'Jump across the water'
 }
 else if(bridges.some(([l,u])=>s>=l-5&&s<u))msg='Stay on the planks and keep moving'
 else if(rises.some(b=>b-s<4&&b>s))msg='Run up to the wall to climb'
 else if(animals.some(o=>o.s-s<5&&o.s>s))msg='Avoid the crocodile or jump over it'
 else if(s>=finish-6)msg=coral?'Claim the pearl':frost?'Claim the iceheart':eclipse?'Claim the crown':ridge?'Claim the sunstone':temple?'Touch the firestone':falls?'Touch the moonstone':'Touch the emerald'
 if(expert){
  textAt('clock',raceTime(elapsed))
  $('trial').classList.toggle('late',elapsed>par||life<3||!!record.retried)
  msg=expertHint(msg,gap,obstacle,upcoming,signal)
 }
 if(ridge)msg=sunspire.cue(msg,gap)
 textAt('hint',msg);textAt('meters',(ridge?max(0,Math.ceil(finish-s)):Math.ceil(hypot(finish-s,trail(finish)-a)))+' m')
 $('title').style.opacity=elapsed<3&&!msg&&closeUp<.13&&(!ridge||checkpoint===0)?'1':'0'
 $('compass').querySelector('b').style.transform='translateX('+clamp(deltaAngle(Math.atan2(trail(finish)-a,finish-s)-yaw)*60,-65,65)+'px)'
}
function view(dt){
 const opening=state==='intro',u=opening?timed(intro,.83,5.8):1
 const portrait=opening?1-timed(intro,.3,3.92):0
 if(!on||roll>0||rig.speed>1.9)inspect=0
 closeUp=lag(closeUp,inspect*timed(rig.speed,1.92,.21),inspect>closeUp?9:14,dt)
 const near=1.02/Math.tan(camera.fov*PI/360)*.46+max(0,.8-camera.aspect)*.62
 let zoom=mix(mix(3.28,4.57,u),near+.32,portrait)
 let angle=yaw+2.78*(1-u)
 let yTarget=held?held.h:climb?h:altitude(s)
 base=mix(base,yTarget,1-Math.exp(-6*dt))
 const soaring=glide?glide.open:0
 focus.lerp(vec(a,base+(.25+.74*soaring)*(h-base),-s),1-Math.exp(-dt*13))
 let radius=mix(zoom+min(.73,abs(speed)*.099)+(held?.99:0),near,closeUp)
 let approach=0
 for(let [l,b] of gaps)approach=max(approach,ease((s-l+10)/7)*ease((b+4-s)/4))
 radius+=soaring*(1.67+clamp(1-camera.aspect,0,.7)*4.4)
 // Frame the runner more closely on clear ground. Keep the elevated
 // view for jumps, bridges, portrait screens and camera inspection.
 const chase=!practice?u*(1-approach)*(1-soaring)*(1-closeUp)*timed(camera.aspect,.85,1.45):0
 // On open ground a full jump can lift the hat above the close
 // chase frame. Raise the camera and its target together at the apex.
 const liftView=held||climb||glide?0:.427*chase*ease((h-base-.13)/1.44)
 radius-=chase*(1.31+min(.72,abs(speed)*.11))
 let height=mix(1.582,2.46,u)+min(.74,abs(speed)*.1)+.96*approach-chase*(.585+min(.56,abs(speed)*.086))
 height=mix(height+1.71*soaring,1.6,closeUp)+pitch*(1-.76*closeUp)+liftView
 if(s>4&&state!=='intro'){
  for(let r=.5;r<radius;r+=.2){
   const back=s-cos(angle)*r
   if(abs(focus.x-sin(angle)*r-trail(back))>3.6||bars.some(b=>abs(b-back)<.45)&&height<2.4){radius=r;break}
  }
 }
 radius=max(mix(2.28,near,max(closeUp,portrait)),radius)
 camera.position.set(focus.x-sin(angle)*radius,focus.y+height,focus.z+cos(angle)*radius)
 const forward=2*u*(1-closeUp)+.74*soaring,aim=mix(mix(1.24,1.025,u),1.51,max(portrait,closeUp))+.37*soaring
 camera.lookAt(focus.x+sin(angle)*forward,focus.y+aim+liftView,focus.z-cos(angle)*forward)
 let q=state==='intro'?intro:6+elapsed
 const narrow=timed(camera.aspect,1.12,.51)*portrait
 pico.scale.setScalar(.84-.36*portrait-.121*narrow)
 pico.position.set((1.23+sin(q*1.7)*.45)*(1-.5*portrait)*(1-.48*narrow),1.69+.19*narrow+.165*sin(q*3)+max(0,q-4)*.27,-.3+.5*portrait-max(0,q-2.6)*2)
 pico.rotation.y=1.8*(1-ease((q-1.8)/1.4));pico.visible=q<13
 flyPico(q)
}
function frame(now){
 graphics.sample(now)
 let dt=min(.1,max(0,(now-last)*.001));last=now
 if(state==='intro'){
  intro+=dt;t+=dt
  if(dt>0)tickPose(dt)
  if(intro>2.6&&expert)textAt('line',expertTips[rank])
  else if(intro>2.6)textAt('line',['Follow him to the ruins and find the missing relic.','Cross before the last bridge sinks.','Roll under the swinging stones to reach the moonstone.','Watch the grates. Jump when they glow.','Run off the wing marks to glide. Steer through the rings.','Run straight into each vine to catch it.', 'Steer through the rings above the ice.', 'Roll beneath the stones. Jump over the fire.'][rank])
  if(intro>=5.8)endIntro()
 }else if(state==='play'){
  notice-=dt;if(notice<=0)textAt('toast','')
  if(practice)dt*=camp.timeScale
  const n=Math.ceil(dt*100)
  for(let j=0;j<n&&state==='play';j++){t+=dt/n;step(dt/n)}
  hud()
 }
 if(state==='play'||state==='intro'){
  moveActor();view(dt);scenery(s);renderIsland()
 }
 if(ridge&&state==='won'&&dt>0)summit.frame(dt)
 listen();requestAnimationFrame(frame)
}
Promise.all([readyForScene,avatarReady,motionReady]).then(()=>{
 start();last=performance.now();requestAnimationFrame(frame)
}).catch(error=>{
 console.error(error)
 $('load').outerHTML='<p>Could not load the expedition. <a href="">Try again</a></p>'
})
$('film').onclick=endIntro
$('pause').onclick=pause;$('primary').onclick=primary;$('restart').onclick=()=>start(true)
$('sound').onclick=()=>{
 muted=!muted;soundOn();soundscape?.master.gain.setTargetAtTime(muted?0:1,audio.currentTime,.04)
 $('waves').setAttribute('d',muted?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14')
}
function nextRollExit(){
 if(!roll||cos(rollDir)<=.6||steering()[1]<=.12)return
 // The distance remaining in this roll plus a short run-up.
 return rollExits.find(([edge])=>edge>s&&edge-s<=roll*rollSpeed+3.3)
}
function isRollKey(code){return code==='ShiftLeft'||code==='ShiftRight'||code==='Key'+rollKey}
function startRoll(assisted=false){
 const [l,f]=steering()
 if(assisted)heading=0
 else if(hypot(l,f)>.3)heading=Math.atan2(l,f)
 jumpEdge=0;rollPending=false;rollDir=heading;roll=.66;tone(103,.19,54)
}
function action(code,fromCamp=false){
 if(glide&&code!=='KeyQ')return
 if(practice&&!fromCamp&&camp.intercept(code))return
 if(code==='Space'){
  rollPending=false
  // The next bank can be out of reach when a roll ends. Accept the tap
  // now and push off just before the lip, using the normal jump impulse.
  const gap=nextRollExit()
  if(gap)jumpEdge=gap[0]
  jumpTime=jumpEdge ? 0 : (roll>0 ? .29 : .17)
 }
 // One tap anywhere on the way down is enough. Jump, pause, recovery
 // and traversal all discard the request if the landing changes.
 if((code==='Roll'||isRollKey(code))&&!freeze&&!held&&!climb&&!roll&&jumpTime<=0){
  if(on)startRoll()
  else if(lift<0)rollPending=true
 }
 if(code==='KeyQ')yaw=pitch=inspect=0
}
addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||state==='loading')return
 let k=e.code
 if(k==='Tab')return
 if(practice&&e.target===$('drill')){
  if(/^(Arrow.*|Space|Enter)$/.test(k))return
  e.target.blur()
 }
 if(state==='pause'&&e.target.closest?.('select,input')&&k!=='KeyP'&&k!=='Escape')return
 if(e.target.closest?.('a,button')&&(k==='Enter'||state!=='play'&&k==='Space'))return
 if(!isRollKey(k)&&!/^(Key[ASWDQPC]|Arrow.*|Space|Enter|Escape)$/.test(k))return
 e.preventDefault()
 if(e.repeat)return
 soundOn()
 if(state==='intro'){endIntro();if(['Space','Enter','Escape'].includes(k))return}
 if(k==='KeyP'||k==='Escape'){pause();return}
 if(state!=='play'){if(k==='Enter')primary();return}
 if(practice&&camp.demo)return
 keys.add(k);action(k)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{neutral();if(state==='play'&&started)pause()})
addEventListener('pointerdown',()=>{if(!muted)soundOn()})
for(let [id,k] of [['jump','Space'],['roll','Roll']])$(id).onpointerdown=e=>{e.preventDefault();if(state==='play')action(k)}
function pad(e){
 let r=$('pad').getBoundingClientRect(),dx=e.clientX-r.x-r.width/2,dy=e.clientY-r.y-r.height/2,m=max(r.width*.29,hypot(dx,dy))
 const x=dx/m,y=dy/m,f=hypot(x,y)
 // Keep the full-speed rim and give slow movement more thumb travel.
 const response=f<.065?0:Math.pow((f-.065)/.935,1.43)/f
 stick=[x*response,y*response]
 $('nub').style.transform='translate('+x*r.width*.28+'px,'+y*r.height*.28+'px)'
}
$('pad').onpointerdown=e=>{if(practice&&camp.demo)return;padId=e.pointerId;$('pad').setPointerCapture(padId);pad(e)}
cv.addEventListener('wheel',e=>{
 if(state!=='play'||e.ctrlKey||e.metaKey||practice&&camp.demo)return
 e.preventDefault()
 inspect=clip01(inspect-e.deltaY*(e.deltaMode===0?.0018:.058))
},{passive:false})
cv.onpointerdown=e=>{
 if(state!=='play'||practice&&camp.demo||glide)return
 const pointer={id:e.pointerId,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,time:e.timeStamp,solo:!drag}
 if(!drag)drag=pointer
 else if(!pinch){pinch=pointer;drag.solo=false;tap=null}
 else return
 cv.setPointerCapture(e.pointerId)
}
function spread(){return hypot(pinch.x-drag.x,pinch.y-drag.y)}
addEventListener('pointermove',e=>{
 if(e.pointerId===padId)pad(e)
 const p=e.pointerId===drag?.id?drag:e.pointerId===pinch?.id?pinch:null
 if(!p)return
 const distance=pinch?spread():0
 if(!pinch){
  yaw=deltaAngle(yaw+(e.clientX-p.x)*.007)
  pitch=clamp(pitch+(e.clientY-p.y)*.012,-.7,2.7)
 }
 p.x=e.clientX;p.y=e.clientY
 if(pinch)inspect=clip01(inspect+(spread()-distance)/(.54*min(innerHeight,innerWidth)))
})
for(let event of ['pointerup','pointercancel','lostpointercapture'])addEventListener(event,e=>{
 if(e.pointerId===padId){padId=null;stick=[0,0];$('nub').style.transform=''}
 if(e.pointerId===drag?.id){
  if(e.type==='pointerup'&&e.pointerType==='touch'&&drag.solo&&e.timeStamp-drag.time<245&&hypot(drag.x0-e.clientX,drag.y0-e.clientY)<12){
   if(tap&&e.timeStamp-tap.time<360&&hypot(tap.x-e.clientX,tap.y-e.clientY)<45){
    action('KeyQ');tap=null
   }else tap={time:e.timeStamp,x:e.clientX,y:e.clientY}
  }
  drag=pinch;pinch=null
 }
 else if(e.pointerId===pinch?.id)pinch=null
})
