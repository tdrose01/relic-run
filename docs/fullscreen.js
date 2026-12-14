// Android Chrome requires a direct tap. Fullscreen the document so the
// control pad and menus stay with the game, including after rotation.
;(()=>{
 const button=document.getElementById('full')
 const embedded=window.frameElement?.id==='runLevel'
 const owner=embedded?parent.document:document
 const root=owner.documentElement
 const icon=button.querySelector('path')
 const expand='M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'
 const collapse='M9 4v5H4m11-5v5h5m0 6h-5v5m-6 0v-5H4'
 const active=()=>!!(owner.fullscreenElement||owner.webkitFullscreenElement)
 function sync(){
  const on=active()
  document.documentElement.classList.toggle('expanded',on)
  button.title=on?'Exit fullscreen':'Fullscreen'
  button.setAttribute('aria-label',button.title)
  button.setAttribute('aria-pressed',String(on))
  icon.setAttribute('d',on?collapse:expand)
  if(on)document.getElementById('screenTip')?.remove()
 }
 let pending=false,timer
 function explain(message){
  let el=document.getElementById('screenTip')
  if(!el){
   el=document.createElement('div')
   el.id='screenTip';el.setAttribute('role','status')
   document.body.append(el)
  }
  el.textContent=message
  clearTimeout(timer)
  timer=setTimeout(()=>el.remove(),6000)
 }
 button.addEventListener('click',async()=>{
  if(pending)return
  pending=true
  try{
   if(active()){
    if(owner.exitFullscreen)await owner.exitFullscreen()
    else await owner.webkitExitFullscreen()
   }else if(root.requestFullscreen&&owner.fullscreenEnabled!==false){
    await root.requestFullscreen({navigationUI:'hide'})
   }else if(!root.requestFullscreen&&root.webkitRequestFullscreen&&owner.webkitFullscreenEnabled!==false){
    await root.webkitRequestFullscreen()
   }else throw Error('Unavailable')
  }catch{
   explain(active()?'Use Back or Esc to exit fullscreen.':
    /Android/i.test(navigator.userAgent)?'Fullscreen unavailable here. Open the game link in Chrome and tap ⛶.':
    'Fullscreen unavailable here. Open the game in a separate browser tab.')
  }finally{pending=false;sync()}
 })
 const events=['fullscreenchange','webkitfullscreenchange']
 function observe(){
  for(const type of events)owner.addEventListener(type,sync)
  sync()
 }
 addEventListener('pageshow',observe)
 addEventListener('pagehide',()=>{for(const type of events)owner.removeEventListener(type,sync)})
 observe()

// Loading a different top-level document would drop Android out of
// fullscreen. Keep the map as the fullscreen owner only if requested.
if(!embedded&&document.getElementById('practiceLink')){
 const map=document.querySelector('main')
 map.addEventListener('click',event=>{
  const link=event.target.closest('a.island,#practiceLink')
  if(!link||!active()||event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.altKey||event.shiftKey)return
  event.preventDefault()
  const view=document.createElement('iframe')
  view.id='runLevel';view.title='Relic Run';view.src=link.href
  view.addEventListener('load',()=>{
   const level=view.contentDocument
   if(!level){location.assign(link.href);return}
   if(level.getElementById('practiceLink')){
    // A new Expert player may leave islands 6–8 before reaching a flag.
    // Carry the destination through even when there is no saved trail.
    const outer=level.location.hash==='#outer'
    view.remove();map.hidden=false;refresh()
    if(outer)showMap(true)
    link.focus({preventScroll:true})
   }else view.focus({preventScroll:true})
  })
  map.hidden=true;document.body.append(view)
 })
}
})()
