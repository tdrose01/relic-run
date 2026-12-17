'use strict'
// Render resolution and water updates can change independently of physics.
// A manual choice in Pause overrides automatic scaling until changed again.
function graphicsSettings(){
 const key='relic-run.graphics.1'
 let mode=graphicsParam()
 if(!mode)try{mode=localStorage.getItem(key)}catch{}
 if(!graphicsModes.includes(mode)||practice)mode='auto'
 let tier=0,lastTime=0,total=0,frames=0,stable=0
 const settings={
  get high(){return mode==='cinematic'},
  get fast(){return mode==='performance'||(mode==='auto'&&tier>=2)},
  get shadows(){return this.high?2048:mode==='performance'?768:lite?896:1536},
  get reflection(){return this.fast?0:this.high?.53:lite?.32:tier?.28:.39},
  get interval(){return this.high?0:lite||tier?.052:.032},
  ratio(width,height){
   const limit=this.high?2:mode==='performance'?(lite?.71:1):lite?.88:1.64
   const budget=this.high?3686400:this.fast?748000:lite?535000:2500000
   const scale=mode==='auto'?[1,.84,.76,.61][tier]:1
   return Math.min(devicePixelRatio*(this.high?1.16:1),limit,Math.sqrt(budget/(width*height)))*scale
  },
  sample(now){
   if(mode!=='auto'||practice||state!=='play'&&state!=='intro'){
    lastTime=frames=total=0
    return
   }
   if(lastTime){
    total+=Math.min(160,Math.max(1,now-lastTime))
    frames++
   }
   lastTime=now
   if(frames<24||total<925)return
   const ms=total/frames
   total=frames=0
   // Step down quickly on a struggling GPU. Only climb back after
   // several smooth seconds, to avoid oscillating at the boundary.
   stable=ms<19?stable+1:0
   const next=ms>33?Math.min(3,tier+(ms>70?2:1)):stable>=5?Math.max(0,tier-1):tier
   if(next!==tier){tier=next;stable=0;resize()}
  }
 }
 if(!practice){
  const label=document.createElement('label'),list=document.createElement('select')
  list.id='graphics'
  label.append('Graphics',list)
  for(const value of graphicsModes)list.add(new Option(value[0].toUpperCase()+value.slice(1),value))
  list.value=mode
  list.onchange=()=>{
   mode=list.value
   tier=stable=total=frames=lastTime=0
   try{localStorage.setItem(key,mode)}catch{}
   // Keep shared links consistent, including fullscreen's parent map.
   for(const w of window.frameElement?.id==='runLevel'?[window,parent]:[window]){
    const url=new URL(w.location.href)
    if(!url.searchParams.has('quality'))continue
    url.searchParams.set('quality',mode)
    w.history.replaceState(w.history.state,'',url)
   }
   for(const link of document.querySelectorAll('a[href^="./"]')){
    link.href=modeLink('./',expertLink)+(expertLink&&outer?'#outer':'')
   }
   if(settings.shadows!==sun.shadow.mapSize.x){
    sun.shadow.map?.dispose()
    sun.shadow.map=null
    sun.shadow.mapSize.setScalar(settings.shadows)
   }
   resize()
  }
  $('rollOptions').append(label)
 }
 return settings
}
