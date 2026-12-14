// Drive the real controller and collision loop without waiting on GPU frames.
// No teleporting, forced pickups, invincibility or changes to course physics.
() => {
 const check=(ok,msg)=>{
  if(!ok)throw Error(chapter+' at '+s.toFixed(2)+'m: '+msg+' '+$('toast').textContent)
 }
 const advance=(fps=30)=>{
  const steps=Math.ceil(100/fps),dt=1/(fps*steps)
  for(let i=0;i<steps&&state==='play';i++){t+=dt;step(dt)}
 }
 endIntro()
 check(expert&&gates.length>0,'Missing Expert layout')
 muted=true
 if(chapter==='jungle'){
  // A straight run must stop at the first door, even with auto-roll.
  autoRoll=true
  for(let remaining=2;remaining>=0;remaining--){
   keys.add('KeyW')
   for(let i=0;i<100&&!freeze;i++)advance()
   check(freeze&&life===remaining&&$('toast').textContent.includes('Gate'),'Door missed')
   for(let i=0;i<30&&freeze;i++)advance()
   const saved=readBook()[chapter].trail
   check(remaining?saved?.life===remaining:!saved,'Wrong heart count after a hit')
  }
  check(state==='lost','Three hits should end the run')
  $('primary').click()
  check(state==='play'&&life===3&&s===0&&!score,'Try again must restart the island')
 }
 const jumpsAt=[
  ...vents.map(z=>[z,2.5]),...jumps.map(([z])=>[z,1]),
  ...pits.filter(([,dx])=>Math.abs(dx)<1.4).map(([z])=>[z,2.55]),
  ...beastsAt.map(([z])=>[z,2.45])
 ]
 function run({keyboard=false,assist=false,missFlight=false,slow=false}={}){
  start(true)
  autoRoll=assist
  const pressed=new Set(),fps=keyboard?60:30
  const rect=$('pad').getBoundingClientRect()
  const button=id=>$(id).dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch'}))
  const jump=()=>keyboard?action('Space'):button('jump')
  if(slow){
   keys.add('KeyW');advance();keys.clear()
   for(let i=0;i<fps*6;i++)advance(fps)
  }
  for(let frame=0;frame<fps*80&&state==='play';frame++){
   const target=tokens.find(o=>!o.got&&o.s>=s-.78)
   const gate=gates.find(([z])=>z>=s-.04&&z<s+1.36)
   let offset=target&&target.s-s<6?target.g.position.x-trail(target.s):0
   if(gate)offset=gate[1]*1.95
   const dx=offset-(a-trail(s))
   const tuck=!autoRoll&&!roll&&rollObstacles.some(z=>z>s&&z-s<2.45)
   const straight=held||climb||roll||tuck||missFlight&&glide
   if(keyboard){
    keys.clear();keys.add('KeyW')
    if(!straight&&Math.abs(dx)>.27)keys.add(dx>0?'KeyD':'KeyA')
    if(tuck)action('KeyE')
    const exit=roll&&roll<.45&&nextRollExit()
    if(exit&&!pressed.has(exit[0])){jump();pressed.add(exit[0])}
   }else{
    const x=straight?0:clamp(dx*1.19,-.95,.95)
    pad({clientX:rect.x+rect.width*(.5+x*.32),clientY:rect.y+rect.height*.18})
    if(tuck)button('roll')
   }
   for(const [z,distance] of jumpsAt){
    if(s>=z-distance&&s<z&&on&&!pressed.has(z)){jump();pressed.add(z)}
   }
   advance(fps)
   if(frame%6===0)hud()
   if(freeze){
    check(missFlight&&$('toast').textContent.includes('Rings'),'Unexpected hit')
    for(let i=0;i<30&&freeze;i++)advance()
    const flight=gaps.find(g=>g[2]==='glide')
    check(life===2&&s===flags[checkpoint]&&s<flight[0],'Flight must retry from takeoff flag')
    return
   }
  }
  check(!missFlight&&state==='won'&&life===3,'Run did not finish cleanly')
  check(score===tokens.length,'Missed coins '+tokens.filter(o=>!o.got).map(o=>o.s))
  check($('earnedStars').querySelectorAll('.lit').length===(slow?2:3),'Wrong run medals')
  const saved=readBook()[chapter]
  check(!saved.trail&&stars(saved)===(slow?2:3),'Wrong saved medals')
  return +elapsed.toFixed(2)
 }
 if(chapter==='jungle')run({slow:true})
 if(ridge)run({missFlight:true})
 const touch=run(),keyboard=run({keyboard:true,assist:true})
 check(touch<=par&&keyboard<=par,'Par out of reach')
 return {chapter,touch,keyboard,par,coins:tokens.length}
}
