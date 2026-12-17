'use strict'
// The URL carries the chosen campaign through links, fullscreen and reloads.
// A shared device can always return to Normal at the original address.
const campaign=['jungle','creek','falls','temple','ridge','coral','frost','eclipse']
const titles=['Emerald Jungle','Crocodile Creek','Moonlit Falls','Ember Temple','Sunspire Ridge','Coral Reach','Frostspire','Eclipse Crown']
const parSeconds={jungle:31,creek:35,falls:39,temple:42,ridge:46,coral:50,frost:54,eclipse:60}
const expertLink=new URLSearchParams(location.search).get('mode')==='expert'
let expert=expertLink&&!location.pathname.endsWith('/practice.html')
const graphicsModes=['auto','cinematic','performance']
function graphicsParam(){
 const mode=new URLSearchParams(location.search).get('quality')
 return graphicsModes.includes(mode)?mode:null
}
// Preserve the release selected by a shared play link across page loads.
function modeLink(path,hard=expert){
 const query=new URLSearchParams(),version=new URLSearchParams(location.search).get('v')
 if(hard)query.set('mode','expert')
 if(version)query.set('v',version)
 const quality=graphicsParam()
 if(quality)query.set('quality',quality)
 return path+(query.toString()?'?'+query:'')
}
function progressKey(){return expert?'relic-run.expert.1':'relic-run.expedition.1'}
function readBook(){
 let book
 try{book=JSON.parse(localStorage.getItem(progressKey()))}catch{}
 // Only the original expedition had a release without saved victories.
 if(!expert&&(!book?.jungle||!book.creek))book={jungle:{clear:true},creek:{}}
 if(!book||typeof book!=='object'||Array.isArray(book))book={}
 for(const id of campaign)book[id]??={}
 return book
}
function writeBook(book){
 try{localStorage.setItem(progressKey(),JSON.stringify(book));return true}catch{return false}
}
function stars(entry){return Number(!!entry.clear)+Number(!!entry.all)+Number(!!entry.perfect)}
function raceTime(seconds){
 const ticks=Math.ceil(seconds*10-1e-7),tenths=ticks%600
 return Math.floor(ticks/600)+':'+String(Math.floor(tenths/10)).padStart(2,'0')+'.'+ticks%10
}
