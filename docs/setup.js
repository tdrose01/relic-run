'use strict'
const $=id=>document.getElementById(id),cv=$('game'),chapter=location.pathname.split('/').pop().split('.')[0]
const coral=chapter==='coral',frost=chapter==='frost',eclipse=chapter==='eclipse'
const outer=coral||frost||eclipse
const practice=chapter==='practice',ridge=chapter==='ridge'||outer
const creek=chapter==='creek',falls=chapter==='falls',temple=chapter==='temple',later=falls||temple
const rank=campaign.indexOf(chapter),nextStage=campaign[rank+1]
for(const link of document.querySelectorAll('a[href="./"]')){
 link.href=modeLink('./',expertLink)+(expertLink&&outer?'#outer':'')
}
if(expert){
 document.body.classList.add('expert')
 const fallback=$('loading').querySelector('a')
 if(fallback){fallback.textContent='World map'}
 document.title='Expert · '+document.title
}
const T=THREE,V=T.Vector3,vec=(...v)=>new V(...v),scene=new T.Scene(),camera=new T.PerspectiveCamera(54,1,.07,115)
const {sin,cos,abs,min,max,floor:F,PI,hypot}=Math,clamp=(n,a,b)=>min(b,max(a,n))
let probe=document.createElement('canvas').getContext('webgl2')
if(!probe){
 if(!later&&!practice&&!ridge&&!expert)location.replace('classic-'+chapter+'.html')
 else $('load').outerHTML='<p>3D levels need WebGL 2. Enable hardware acceleration or try another browser.</p>'
 throw new Error('WebGL 2 is unavailable')
}
const ext=probe.getExtension('WEBGL_debug_renderer_info'),lite=!!(ext&&/swiftshader|llvmpipe|software/i.test(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL)))
probe.getExtension('WEBGL_lose_context')?.loseContext()
const graphics=graphicsSettings()
const renderer=new T.WebGLRenderer({canvas:cv,antialias:practice&&!lite,powerPreference:'high-performance'})
renderer.shadowMap.enabled=!lite||!practice;renderer.shadowMap.type=T.PCFSoftShadowMap
const sun=new T.DirectionalLight(creek?0xffcf95:0xffedc1,2.25),sky=new T.HemisphereLight(0xfffaff,0x9d977a,1.56),fill=new T.DirectionalLight(0xffefd5,1.16)
fill.position.set(4,6,6);scene.add(sun,sun.target,sky,fill)
sun.castShadow=true;sun.shadow.mapSize.setScalar(graphics.shadows)
Object.assign(sun.shadow.camera,{near:1,far:54,left:-13,right:13,top:13,bottom:-13})
sun.shadow.bias=-.00035;sun.shadow.normalBias=.025
scene.fog=new T.FogExp2(creek?0xfadaa9:0xb2ccc1,.036)
if(later){
 sun.color.setHex(falls?0xa1caff:0xffac68)
 sky.color.setHex(falls?0x89b5e9:0xffb687)
 sky.groundColor.setHex(falls?0x273872:0xf25a26)
 fill.color.setHex(falls?0xb4caff:0xffcc9a)
 scene.fog=new T.FogExp2(falls?0x42648f:0xae4830,falls?.044:.039)
}
if(practice){
 sun.color.setHex(0xffdda3)
 fill.color.setHex(0xfff3db)
 scene.fog=new T.FogExp2(0xe7d4a9,.035)
}
if(ridge){
 sun.color.setHex(0xffe4b4);sun.intensity=2.15
 sky.color.setHex(0xfffaff);sky.groundColor.setHex(0x9392ad);sky.intensity=1.36
 fill.color.setHex(0xffeee2);fill.intensity=.96
 scene.fog=new T.FogExp2(0xffe7c9,.026)
}
if(outer){
 sun.color.setHex(coral?0xfff6db:frost?0xd3ebff:0xff9852)
 sky.color.setHex(coral?0xa8efff:frost?0x90caff:0xf1a3ac)
 sky.groundColor.setHex(coral?0x4fa8aa:frost?0x607cca:0xc13724)
 scene.fog.color.setHex(coral?0x8ddfe7:frost?0x97b8e4:0xb14333)
}
// A lower key light throws the ruins' shadows back toward the chase camera.
const causeway=!ridge&&!practice
if(causeway){
 if(!later){
  sky.color.setHex(0xd6ebff)
  sky.groundColor.setHex(0xaf7959)
  sun.color.setHex(creek?0xffd698:0xffe4b9)
  scene.fog.color.setHex(creek?0xf9c695:0xded8b8)
 }
}
if(!practice){
 // A broad sky fill keeps the explorer readable against bright scenery.
 sun.intensity=falls?3.9:temple||eclipse?4.75:ridge?5.4:7.9
 sky.intensity=falls?1.24:.99
 fill.intensity=causeway&&!later?.55:.68
 scene.fog.density*=later?.61:ridge?.396:.392
}
// Keep terrain, fabric, water and the lens aligned with the skyline.
const sunlight=vec(frost?12.5:ridge&&!outer?5.6:eclipse?9:-6.4,
 frost?6.1:ridge&&!outer?3.8:causeway&&!later?3.83:6.8,-21)
scene.background=scene.fog.color
let audio,soundscape,muted=false,t=0,state='loading',held=null,glide=null,phase=0,on=true,life=3
let drawWidth=0,drawHeight=0
function resize(){
 // The browser bars and device rotation can change the canvas size in
 // separate frames. Match its final CSS box, even during a paused game.
 const width=cv.clientWidth,height=cv.clientHeight
 if(!width||!height)return
 const ratio=graphics.ratio(width,height)
 if(drawWidth===width*ratio&&drawHeight===height*ratio)return
 drawWidth=width*ratio;drawHeight=height*ratio
 renderer.setSize(drawWidth,drawHeight,false)
 camera.aspect=width/height;camera.fov=clamp(56/camera.aspect+20,53,78);camera.updateProjectionMatrix()
 if(state==='pause'||state==='won'||state==='lost')renderIsland()
}
addEventListener('resize',resize)
if(window.ResizeObserver)new ResizeObserver(resize).observe(cv)
resize()
// Route distances in metres, lateral offsets relative to the trail centre.
// Lay out the outer islands' coins around each traversal. Flight lanes
// alternate across the trail, with six metres of runway on each end.
function outerCourse(course){
 const {finish,gaps,rises}=course, treasures=[]
 for(let z=3;z<finish-2;z+=4){
  if(!gaps.some(([l,r])=>z>=l-1&&z<=r+1)&&!rises.some(d=>abs(d-z)<1.6))treasures.push([z,0])
 }
 for(const [l,r,type] of gaps){
  if(type==='glide'){
   const count=1+Math.round((r-l-12)/10)
   for(let i=0;i<count;i++)treasures.push([l+6+i*(r-l-12)/(count-1),[0,1.45,-1.5,1.55,-1.4][i]])
  }else if(type==='bridge'){
   for(let z=l+2;z<=r-1;z+=4)treasures.push([z,0])
  }else treasures.push([(l+r)/2,0])
 }
 return {...course,pits:[],treasures:treasures.sort((a,b)=>a[0]-b[0])}
}
const courses={
 coral:outerCourse({
  finish:284,flags:[0,30,72,122,177,217,250],rises:[76,210],
  trail:s=>1.52*sin(s*.131)+.53*sin(s*.234),
  gaps:[[12,15.3],[22,25.4],[38,47,'vine'],[58,70,'bridge'],[86,95,'vine'],[106,115,'vine'],
   [130,172,'glide'],[188,201,'bridge'],[225,234,'vine'],[258,261.4],[268,271.5]],
  bars:[18,204,264],pendulums:[54,184,245,277]
 }),
 frost:outerCourse({
  finish:314,flags:[0,30,88,127,165,229,265],rises:[113,252],
  trail:s=>1.31*sin(s*.148)-.65*sin(s*.207),
  gaps:[[14,17.45],[24,27.45],[38,82,'glide'],[99,102.5],[135,148,'bridge'],[154,157.45],
   [173,225,'glide'],[240,249,'vine'],[277,280.45],[287,290.5],[297,300.5]],
  bars:[20,150,283,303],pendulums:[10,95,106,236,273,293]
 }),
 eclipse:outerCourse({
  finish:342,flags:[0,36,94,133,175,241,284,315],rises:[126,276],
  trail:s=>1.64*sin(s*.121)+.49*sin(s*.267),
  gaps:[[18,21.4],[28,31.5],[44,86,'glide'],[106,109.45],[141,150,'vine'],[165,168.45],
   [183,235,'glide'],[257,269,'bridge'],[292,295.5],[302,305.5],[323,326.5]],
  bars:[24,113,253,298,329],pendulums:[14,102,161,288,319],
  vents:[8,119,156,248,310,335]
 }),
 ridge:{
  finish:260,flags:[0,31,72,107,142,189,220],rises:[103,210],
  trail:s=>1.48*sin(s*.134)-.54*sin(s*.239),
  gaps:[[12,15.25],[22,25.25],[39,67,'glide'],[83,92,'bridge'],[97,100.36],
    [119,128,'vine'],[151,184,'glide'],[201,204.38],[228,231.45],[238,241.44],[248,251.5]],
  pits:[[113,-1.75]],bars:[18,136,234],pendulums:[79,197],
  treasures:[[3,0],[6,0],[10,0],[13.6,0],[17,0],[20.75,0],[23.5,0],[28,.7],[32.5,0],[36,0],
    [45,0],[53,-1.65],[61,1.42],[69,0],[74,0],[78,0],[82,0],[85.5,0],[89.5,0],[94,0],[98.5,0],
    [102,0],[107.8,.5],[113,1.2],[117,0],[123.5,0],[130,0],[135.5,0],[139,0],[144,0],[148,0],
    [157.5,-1.45],[167.5,1.58],[177,-1.6],[186,0],[191,.4],[196,0],[199.7,0],[202.5,0],
    [207,0],[214,0],[218,.45],[223,0],[226.6,0],[229.5,0],[233,0],[236.8,0],[239.7,0],[245,0],[249.8,0],[255,0]]
 },
 // The last stretch matches the banks and low log at the end of the creek.
 practice:{
  finish:82,flags:[0,16,33,54],rises:[],
  trail:s=>.98*sin(s*.17)-.35*sin(s*.28),
  gaps:[[25,27.75],[42,45.15],[63,66.35],[73,76.35]],
  pits:[],bars:[9,48,69],treasures:[]
 },
 jungle:{
  finish:124,flags:[0,27,56,85,108],rises:[35,82],
  trail:s=>2.25*sin(s*.135)-1.2*sin(s*.248),
  gaps:[[16,18.6],[44,53,'vine'],[66,69.2],[76,79.15],[91,100,'vine'],[113,116.35]],
  pits:[[10,0],[30,-1.4],[61,.7],[88,-1.5]],bars:[24,72,106],
  treasures:[[3.4,0],[6,0],[10,-2.2],[14,0],[17.4,0],[21,.4],[26,0],[31,1],[38,.3],[42,0],[48.5,0],[56,0],[61,-1.8],[67.5,0],[71,0],[77.4,0],[84,0],[89,.8],[95.5,0],[111,-1.22],[114.5,0]]
 },
 creek:{
  finish:149,flags:[0,30,62,94,123],rises:[39,92],
  trail:s=>2.35*sin(.124*s)-1.4*sin(.241*s),
  gaps:[[13,16],[21,24.15],[46,54,'bridge'],[69,78,'vine'],[100,109,'vine'],[129,132.35],[139,142.35]],
  pits:[[34,-1.4],[85,.3],[120,1.7]],bars:[59,135],
  beastsAt:[[9,-1.3],[27,1.4],[65,1.3],[42,-1.5],[117.5,.8],[145,-1.7]],
  treasures:[[3,0],[6,-.4],[10,1],[14.5,0],[19,0],[22.5,0],[28,-1],[35,1.1],[42,0],[49,0],[53,0],[60,0],[66,0],[74,0],[82,-1],[88,-1.8],[96,1],[104,0],[112.45,0],[114,0],[122,-.6],[130,0],[140.5,0],[146,.6]]
 },
 falls:{
  finish:177,flags:[0,34,69,103,140],rises:[28,95,149],
  trail:s=>2.9*sin(s*.116)-1.52*sin(s*.22),
  gaps:[[17,20.35],[39,49,'bridge'],[57,60.45],[77,86,'vine'],[109,112.5],[126,136,'bridge'],[155,158.45],[165,168.55]],
  pendulums:[10,53,74,119,145,172],pits:[[24,-.45],[64,.6],[99,-.8],[151,1.85]],bars:[91,105],
  treasures:[[3,0],[7,0],[11,0],[15,0],[18.6,0],[24,1.55],[31,0],[36,-1.25],[40,0],[44,0],[48,0],[53,0],[58.7,0],[64,-1.45],[70,0],[74,0],[81,0],[91,0],[99,1.25],[106,0],[111,0],[119,0],[124,0],[129,0],[133,0],[140,1.25],[146,0],[151,-1],[157,0],[166.7,0],[172,0]]
 },
 temple:{
  finish:204,flags:[0,36,75,112,148,182],rises:[30,89,140],
  trail:s=>2.1*sin(s*.17)-1.1*sin(s*.282),
  gaps:[[21,24.45],[42,51,'vine'],[65,68.55],[79,86,'bridge'],[100,103.55],[119,122.6],[132,135.55],[158,167,'vine'],[186,189.6]],
  pendulums:[15,57,94,127,152,195],vents:[8,28,39,61,73,106.8,115,144,179,200],
  pits:[[54,-1.9]],bars:[138,174],
  treasures:[[3,0],[8,0],[14,0],[19,1.18],[22.7,0],[28,0],[33,-1.3],[39,0],[46,0],[54,0],[57,0],[61,0],[66.7,0],[73,0],[80,0],[84,0],[90,1.15],[95,0],[101.8,0],[107,0],[115,0],[121,0],[127,0],[134,0],[138,0],[144,0],[152,0],[162.5,0],[172,0],[175,0],[179,0],[187.8,0],[194,0],[200,0]]
 }
}
const course=expert?expertCourse(chapter,courses[chapter]):courses[chapter]
const {finish,flags,rises,trail,gaps,pits,bars,beastsAt=[],treasures,pendulums=[],vents=[],gates=[],breaks=[]}=course
const jumps=[...gaps.filter(g=>!g[2]),...breaks].sort((a,b)=>a[0]-b[0])
const par=parSeconds[chapter]
const gateEdge=rank<2?.86:rank<5?1.02:1.14
const missingPlank=z=>breaks.some(([l,r])=>z>l&&z<r)
const altitude=s=>rises.reduce((h,d)=>h+1.65*(s>=d?max(0,1-max(0,s-d-5)/9):0),0)
const bridges=gaps.filter(g=>g[2]==='bridge')
const bridgeWidth=expert?(rank<4?2.2:1.96):ridge?2.55:temple?2.4:falls?2.68:3
