'use strict'
// CC0 scans and their source credits are under terrain/. Only the current
// route's surface set is requested. Color maps are sRGB, data maps linear.
function surfaceLibrary(loader,tiles,flecks,clock,panorama){
 const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 function scan(name,channel){
  const image=loader.load('terrain/'+name+'_'+channel+'.jpg')
  if(channel==='Diffuse')image.colorSpace=T.SRGBColorSpace
  image.wrapS=image.wrapT=T.RepeatWrapping
  image.anisotropy=anisotropy
  return image
 }
 function surface(name,options,withARM=true){
  const arm=withARM?scan(name,'arm'):null
  return new T.MeshStandardMaterial({
   map:scan(name,'Diffuse'),normalMap:scan(name,'nor_gl'),
   roughnessMap:arm,aoMap:arm,...options
  })
 }
 const stone=surface('rock_05',{roughness:1.35,color:0xe0d7c7})
 const timber=new T.MeshStandardMaterial({map:tiles[3],bumpMap:tiles[3],bumpScale:.12,roughness:.78})
 const moss=new T.MeshStandardMaterial({map:tiles[1],color:0x77a765,roughness:1})
 const bark=ridge?timber:surface('bark_brown_02',{roughness:.9},false)
 bark.normalScale.setScalar(.62)
 const cliff=!practice?surface('cliff_side',{roughness:.91,vertexColors:true,side:T.DoubleSide}):null
 const name=creek||falls?'monastery_stone_floor':frost||eclipse?'stone_pavers':'red_sandstone_pavement'
 const scale=name==='monastery_stone_floor'?.32:name==='stone_pavers'?.29:.25
 const road=surface(name,{vertexColors:true,roughness:.87})
 road.normalScale.setScalar(creek||falls?.65:1.12)
 const displacement=scan(name,'Displacement')
 // Crossing a paving joint changes the sampled UV, but not the path used
 // by the simulation. Constant gradients keep mip selection stable there.
 road.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{
   heightField:{value:displacement},canopy:{value:flecks},soil:{value:tiles[1]},
   skyPlate:{value:panorama},seconds:clock,unitScale:{value:scale},
   damp:{value:frost?.94:creek||falls?.84:temple||eclipse?.14:coral?.49:.31}
  })
  shader.vertexShader='varying vec3 worldPt;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n worldPt=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader=`
   varying vec3 worldPt;
   uniform sampler2D heightField,canopy,soil,skyPlate;
   uniform float seconds,unitScale,damp;
   `+shader.fragmentShader.replace('#include <map_fragment>',`
    vec3 eye=cameraPosition-worldPt;
    float dist=length(eye);
    vec2 st=vMapUv,dx=dFdx(st),dy=dFdy(st);
    float relief=1.-smoothstep(5.,17.,dist);
    vec2 slope=vec2(eye.x,-eye.z)/max(eye.y,.32*dist);
    vec2 ray=slope*unitScale*.059*relief;
    float surfaceHeight=textureGrad(heightField,st,dx,dy).r;
    if(relief>.001){
     for(int i=0;i<3;i++){
      st=vMapUv+ray*(surfaceHeight-.57);
      surfaceHeight=mix(surfaceHeight,textureGrad(heightField,st,dx,dy).r,.72);
     }
    }
    vec3 arm=textureGrad(roughnessMap,st,dx,dy).rgb;
    vec3 albedo=textureGrad(map,st,dx,dy).rgb;
    vec3 grit=texture2D(soil,worldPt.xz*.36).rgb;
    float stain=texture2D(canopy,worldPt.xz*.092).r;
    float edge=smoothstep(1.8,3.33,abs(vColor.b)+.31*stain+.32*grit.g);
    float wet=clamp(damp*(1.37-surfaceHeight+.26*stain-.52*edge),0.,1.);
    float sunPatch=texture2D(canopy,worldPt.xz*.077+vec2(.004*sin(seconds+worldPt.x),.004*cos(seconds*.74+worldPt.z))).r;
    vec3 verge=${frost?'vec3(.51,.72,.91)*(.71+grit.g)':temple||eclipse?'grit*vec3(.41,.18,.13)':'grit*vec3(.68,.91,.58)'};
    vec3 sand=${causeway&&!later?'vec3(2.23,1.68,1.52)':'vec3(1.7)'};
    vec3 worn=mix(albedo*sand,verge,edge);
    worn*=mix(vec3(.57,.65,.73),vec3(1.2,1.13,1.),${ridge?'(.6+.4*sunPatch)':'(.38+.62*sunPatch)'});
    diffuseColor.rgb*=worn*vColor.r*(1.-.23*wet)*(.44+.56*arm.r);
   `).replace('#include <color_fragment>','')
   .replace('#include <roughnessmap_fragment>',`
    float roughnessFactor=clamp(arm.g*roughness-.39*wet+.16*edge+.08*(1.-relief),.22,.98);
   `).replace('#include <normal_fragment_maps>',`
    vec3 detail=textureGrad(normalMap,st,dx,dy).xyz*2.-1.;
    detail.xy*=normalScale*(.51+.49*relief);
    normal=normalize(tbn*detail);
   `).replace('#include <aomap_fragment>',`
    reflectedLight.indirectDiffuse*=arm.r;
    // Very shallow patches reflect a rough, grazing view of the skyline.
    vec3 wn=inverseTransformDirection(normal,viewMatrix);
    vec3 bounce=reflect(-normalize(eye),wn);
    vec2 probe=vec2(.5+.4*bounce.x,.41+.36*bounce.y);
    vec3 skyLight=texture2D(skyPlate,probe,3.).rgb;
    float grazing=pow(1.-clamp(dot(wn,normalize(eye)),0.,1.),3.);
    reflectedLight.indirectSpecular+=skyLight*wet*arm.r*arm.r*(.018+.44*grazing);
   `)
 }
 road.customProgramCacheKey=()=>'paving-'+chapter
 // Veins and lichen continue across the stacked blocks. Carved edges and
 // broken faces retain their own local normal maps.
 stone.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{soil:{value:tiles[1]},canopy:{value:flecks}})
  shader.vertexShader='varying vec3 quarry;\n'+shader.vertexShader.replace('#include <project_vertex>',
   '#include <project_vertex>\n quarry=(modelMatrix*vec4(transformed,1.)).xyz;')
  shader.fragmentShader='varying vec3 quarry;uniform sampler2D soil,canopy;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    vec2 st=vec2(quarry.x+.79*quarry.z,quarry.y+.23*quarry.x-.17*quarry.z);
    vec3 moss=texture2D(soil,st*.53).rgb;
    float moist=texture2D(canopy,st*.16).r;
    float patches=smoothstep(.5,.94,1.-moist+moss.g*.82-.13*quarry.y);
    diffuseColor.rgb*=mix(.59,1.29,moist)*${causeway&&!later?'vec3(1.31,1.03,.92)':'vec3(1.)'};
    diffuseColor.rgb=mix(diffuseColor.rgb,${frost?'vec3(.48,.68,.85)':temple||eclipse?'moss*vec3(.49,.24,.14)':'moss*vec3(.45,.83,.4)'},patches*.8);
   `).replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy=(mapN.xy-.115)*normalScale;'))
 }
 stone.customProgramCacheKey=()=>'quarry-'+chapter
 return {road,stone,bark,timber,moss,cliff,scale}
}
