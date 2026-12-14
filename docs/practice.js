'use strict'
// The camp shares the campaign's steering, actions, collisions and motion.
// Guided timing can wait before a move but never supplies the player's input.
const camp=(()=>{
 let demo=false,guided=true,tip='',queued='',lastMove='',showUntil=0
 const picker=$('drill')
 const drills=Array.from(picker.options,o=>o.text)
 const lastBank=()=>flags[checkpoint+1]??finish-1
 const moves=[...bars.map(d=>({d,key:'roll'})),...gaps.map(([d])=>({d,key:'jump'}))].sort((a,b)=>a.d-b.d)
 function next(){return moves.find(m=>m.d>=s&&m.d<lastBank())}
 function reset(index,watch=false,message=''){
  neutral()
  checkpoint=index;demo=watch;started=false;life=3;elapsed=notice=0
  showUntil=0;lastMove=queued=''
  spawn();state='play'
  $('panel').hidden=$('film').hidden=$('loading').hidden=true
  $('hud').hidden=false
  $('hud').classList.toggle('demo',demo)
  picker.selectedIndex=index
  textAt('number',(index+1)+' / '+drills.length)
  textAt('moveName',drills[index])
  textAt('demoLabel',demo?'Stop demo':'Watch demo')
  $('watch').title=demo?'Stop and try this drill':'Watch this drill'
  $('watch').querySelector('path').setAttribute('d',demo?'M5 5h14v14H5z':'M6 3v18l15-9z')
  $('guide').disabled=demo
  textAt('pace',demo?'½ speed':guided?'Guided':'Full speed')
  textAt('toast','')
  if(message)toast(message,2.6)
  hud()
 }
 function panel(mode){
  queued=''
  if(mode==='won'){
   textAt('label','Creek combo cleared')
   textAt('detail','You made the jump, roll and final leap. Try the same sequence at Crocodile Creek.')
   textAt('primary','Play Crocodile Creek')
  }else{
   textAt('label',demo?'Demo paused':'Practice paused')
   textAt('detail','Choose a drill at the top left. Guided mode waits for each move. Retry as often as you like. Your campaign stays saved.')
  }
 }
 function miss(reason){
  tip=reason==='Hit the log'?(touchControls.matches?'Tap Roll at the mint marks':'Press '+rollKey+' at the mint marks'):
   (touchControls.matches?'Hold the stick up':'Keep W held')+'  ·  Jump at the gold marks'
  beginRecovery();tone(245,.18,186);freeze=.52;neutral()
 }
 function retry(){reset(checkpoint,false,tip)}
 // Wait on the descent for a landing roll, and just past the final log
 // for a queued jump. Pressing earlier in the safe window works too.
 function cue(){
  const m=next()
  if(!m||jumpTime>0||jumpEdge||rollPending||freeze>0)return ''
  const distance=m.d-s
  if(m.key==='roll'){
   if(autoRoll||roll)return ''
   if(on&&distance<=2.5||!on&&lift<0&&h>0&&distance<=3.54)return 'roll'
  }else{
   // This window stays open when a player takes their hand off Forward.
   const rollOut=roll&&cos(rollDir)>.6&&distance<=3.5&&rollExits.some(([edge])=>edge===m.d)
   if(rollOut||on&&!roll&&distance<=1.08&&speed>4.7)return 'jump'
  }
  return ''
 }
 // While stopped at a cue, remember the requested move even if the
 // player lets go of the stick or key to reach it. Full speed never waits.
 const running=()=>steering()[1]>=.88&&!keys.has('KeyC')
 function intercept(code){
  if(demo)return true
  if(!guided)return false
  const move=code==='Space'?'jump':code==='Roll'||isRollKey(code)?'roll':''
  if(!move)return false
  const expected=cue()
  if(!expected)return false
  if(move!==expected)return true
  queued=running()?'':move
  return !!queued
 }
 function beforeStep(){
  if(!demo&&!guided)return false
  const expected=cue()
  if(!expected){queued='';return false}
  if(!demo&&(queued!==expected||!running()))return true
  // Use the ordinary action handler for both buffered inputs and demos.
  queued=''
  action(expected==='roll'?'Roll':'Space',true)
  if(demo){lastMove=expected;showUntil=t+.31}
  return false
 }
 function progress(){
  if(s<lastBank()||!on)return false
  if(demo){reset(checkpoint,false,'Your turn');return true}
  if(checkpoint===drills.length-1){win();return true}
  const name=drills[checkpoint]
  checkpoint++
  picker.selectedIndex=checkpoint
  textAt('number',(checkpoint+1)+' / '+drills.length)
  textAt('moveName',drills[checkpoint])
  toast(name+' cleared',1.35);tone(520,.23,885)
  return false
 }
 function hud(){
  const touch=touchControls.matches,m=next(),distance=m?m.d-s:Infinity
  const waiting=guided&&!demo&&cue()
  const forward=touch?'Hold the stick up':'Hold W or ↑'
  const label={jump:touch?'Tap Jump':'Press Space',roll:touch?'Tap Roll':'Press '+rollKey}
  let highlight='',msg=''
  if(freeze>0)msg='Try again'
  else if(demo&&showUntil>t){
   highlight=lastMove
   msg=lastMove==='roll'?(touch?'Roll':rollKey+'  ·  Roll'):(touch?'Jump':'Space  ·  Jump')
  }else if(!demo&&(!started||on&&!roll&&speed<.15&&!waiting)){
   msg=forward+' to run'
   if(guided)msg+=touch?'  ·  Stops at each move':'  ·  The game waits at each move'
  }else if(queued)msg=(queued==='jump'?'Jump':'Roll')+' ready  ·  '+(touch?'Push the stick up':'Hold W or ↑')
  else if(rollPending)msg='Roll queued for landing'
  else if(jumpEdge)msg='Jump queued  ·  Keep running'
  else if(waiting){
   highlight=waiting
   msg=label[waiting]+(waiting==='jump'?(roll?' during the roll':' to jump'):(on?' to roll':' before landing'))
  }else if(!on&&lift>0)msg=m?.key==='roll'&&!autoRoll?'Get ready to roll on landing':'Keep running'
  else if(m?.key==='roll'&&roll)msg='Rolling'
  else if(m?.key==='roll'&&autoRoll)msg='Auto-roll on  ·  Keep running'
  else if(m?.key==='roll'){
   if(!demo&&(on||lift<0)&&distance<3.85){
    highlight='roll';msg=label.roll+(on?' to roll':' before landing')
   }else msg='Roll at the mint marks'
  }else if(m?.key==='jump'){
   if(!demo&&jumpTime<=0&&(nextRollExit()||on&&!roll&&distance<=1.58)){
    highlight='jump';msg=label.jump+(roll?' during the roll':' to jump')
   }else if(!on)msg='Keep running'
   else if(roll)msg='Get ready to jump'
   else msg='Jump at the gold marks'
  }else if(checkpoint===drills.length-1)msg='Run to the emerald'
  else msg='Run to the flag'
  if(!demo&&!waiting&&on&&!roll&&speed>.15&&speed<4.72&&distance<3&&m?.key==='jump')msg=touch?'Push the stick all the way up':'Run at full speed'
  if(demo)msg='Demo  ·  '+msg
  for(const id of ['roll','rollKeyHint'])$(id).classList.toggle('ready',highlight==='roll')
  for(const id of ['jump','jumpKey'])$(id).classList.toggle('ready',highlight==='jump')
  $('walkKey').classList.toggle('ready',demo||!!queued)
  $('pad').classList.toggle('ready',!!queued)
  if($('hint').dataset.action!==highlight)$('hint').dataset.action=highlight
  textAt('hint',msg)
 }
 picker.onchange=()=>{picker.blur();reset(picker.selectedIndex)}
 $('again').onclick=()=>reset(checkpoint)
 $('watch').onclick=()=>reset(checkpoint,!demo)
 $('guide').onclick=()=>{
  queued='';guided=!guided
  $('guide').setAttribute('aria-pressed',guided)
  textAt('pace',guided?'Guided':'Full speed')
  toast(guided?'The game will wait for your input':'Full speed  ·  No pauses')
  hud()
 }
 return {reset,miss,retry,panel,progress,beforeStep,intercept,hud,get demo(){return demo},get timeScale(){return demo?.5:1}}
})()

// Painted chevrons and rails line up with the real input windows. The
// colours echo the matching HUD buttons and the rings around the timber.
const updateCampScenery=(()=>{
 const pennants=[]
 const mint=new T.MeshBasicMaterial({color:0x75ffcf})
 for(const [edge,isRoll] of [...bars.map(d=>[d,true]),...gaps.map(([d])=>[d,false])]){
  // Keep the landing marks on the far bank even at the short final gap.
  const bank=gaps.find(([,end])=>isRoll&&edge>end&&edge-end<3.6)
  const d=bank?bank[1]+.56:edge-(isRoll?2.47:1.06),ink=isRoll?mint:shine
  const p=new T.Group(),g=group(p,trail(d),.032,-d)
  for(let side of [-1,1]){
   for(let j=0;j<3;j++){
    const step=(j-1)*(bank?.32:isRoll?.59:.32),x=side*1.61+trail(d-step)-trail(d)
    cube(g,ink,x,0,step,.095,.022,isRoll&&!bank?.44:.2)
   }
   cube(g,ink,side*1.22,0,0,.81,.025,.11)
   for(const offset of [-.155,.155]){
    const arm=cube(g,ink,.235*side,0,offset,.59,.027,.125)
    arm.rotation.y=side*(isRoll?.55:-.55)
   }
  }
  combine(p,d,d)
 }
 // Brass lanterns, weathered timber chests and pennants at each trailhead.
 const lanternGlow=radial(0xff962c,.78),shadow=radial(0x1f1006,.85)
 lanternGlow.blending=T.AdditiveBlending
 function chest(p,dir,z,scale){
  const root=group(p,dir*2.05,.02,z)
  root.rotation.y=-dir*.23;root.scale.setScalar(scale)
  const kit=new T.Group()
  for(let j=0;j<5;j++)cube(kit,timber,(j-2)*.166,.34,0,.163,.62,.615)
  cube(kit,barkMat,0,.66,0,.87,.082,.65)
  for(let x of [-.35,.35]){
   cube(kit,timber,x,.345,0,.108,.67,.686)
   cube(kit,0x473831,x,.705,0,.071,.025,.67)
   for(let y of [.075,.592]){
    cube(kit,0x38372e,x,y,.348,.098,.11,.014)
    orb(kit,brass,x,y,.365,.023)
   }
  }
  for(let y of [.082,.589])cube(kit,barkMat,0,y,.324,.607,.07,.054)
  cube(kit,timber,0,.34,.33,.712,.082,.049).rotation.z=.615
  root.add(kit)
  const l=group(root,dir*.11,.7,-.06)
  for(const y of [.04,.35])mesh(l,pipe,0x49351c,0,y,0,.142,.062,.142)
  mesh(l,cone,0x4d3d28,0,.436,0,.166,.123,.166)
  orb(l,shine,0,.2,0,.088,.148,.088)
  for(let v of [-1,1])rod(l,0x443723,[v*.107,.035,0],[v*.107,.36,0],.013)
  mesh(l,new T.TorusGeometry(.11,.014,5,16),0x54422d,0,.535,0)
  mesh(l,flat,lanternGlow,0,.205,.12,1,1)
  mesh(root,flat,shadow,0,.014,0,1.8,1.44).rotation.x=-PI/2
 }
 // A thin strip of stitched cloth. Its top edge stays tied to the cord
 // while the loose end sways more in the wind.
 function clothMaterial(){
 const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true})
 cloth.onBeforeCompile=shader=>{
  shader.uniforms.windTime=clock
  shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\ntransformed.z += uv.y * (.12*sin(windTime*3.1+position.x*5.+uv.y*3.)+.055*sin(windTime*4.2+position.x*9.)) + .065*uv.y;')
 }
 return cloth
 }
 const track=x=>3.64+.53*(x/2.49)**2
 function bunting(p,cloth){
  const pa=[],co=[],uv=[],ia=[]
  for(let j=-4;j<=4;j++){
   const center=j*.529,shade=new T.Color([0xc94823,0xf6a92e,0x088677,0xffd26a,0xd54528][abs(j)])
   for(let row=0;row<=8;row++){
    const f=row/8,x=center+.03*f
    for(let col=-2;col<=2;col++){
     const a=x+.103*col*(1-f*.985),y=track(a)-.025-f*(j===0?.61:.49),k=pa.length/3
     pa.push(a,y,.027*sin(29*a+f));uv.push((col+2)/4,f)
     const c=(row===1?new T.Color(0xffeaaf):shade).clone().multiplyScalar(.84-.2*cos(30*a+f))
     co.push(c.r,c.g,c.b)
     if(row&&col>-2)ia.push(k-6,k-1,k,k-6,k,k-5)
    }
   }
  }
  const geo=new T.BufferGeometry()
  for(let [n,data] of [['position',pa],['color',co],['uv',uv]])geo.setAttribute(n,new T.Float32BufferAttribute(data,n==='uv'?2:3))
  geo.setIndex(ia);geo.computeVertexNormals()
  mesh(p,geo,cloth)
 }
 for(const [index,flag] of flags.entries()){
  const d=flag+3.4,p=new T.Group(),g=group(p,trail(d),0,-d)
  const cloth=clothMaterial(),cord=new T.MeshLambertMaterial({color:0x543d29,transparent:true})
  pennants.push({d,cloth,cord})
  for(let i=-10;i<10;i++){
   const x=.249*i,x2=x+.249
   rod(g,cord,[x,track(x),0],[x2,track(x2),0],.018)
  }
  for(let sign of [-1,1]){
   const x=2.49*sign
   rod(g,timber,[x,-.14,0],[x,4.33,0],.077)
   for(const y of [.15,.34,1.18,3.99,4.13,4.26])mesh(g,pipe,0xbf8141,x,y,0,.089,.062,.089)
   mesh(g,pipe,0x0b7c66,x,.77,0,.08,.74,.08)
   mesh(g,gem,brass,x,4.435,0,.13,.21,.13)
   if(index===0||sign===(index%2?-1:1))chest(g,sign,sign===-1?.92:.23,sign===-1?1.13:.94)
  }
  bunting(g,cloth)
  combine(p,d,d)
 }
 // Fade only the overhead fabric and cord between the runner and camera.
 // On jump approaches the chase camera rises through the arch.
 return s=>{
  for(const {d,cloth,cord} of pennants){
   const side=Math.sign(camera.position.z+d)
   const opacity=1-timed((s-d)*side,.24,2.42)
   cloth.opacity=cord.opacity=opacity
   cloth.visible=cord.visible=opacity>0
  }
 }
})()
