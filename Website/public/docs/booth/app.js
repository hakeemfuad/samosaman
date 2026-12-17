import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import {concepts,components} from './content.js?v=20261108-booth-dialog';
const $=s=>document.querySelector(s);
const params = new URLSearchParams(location.search);
const requestedConcept = params.get('concept');
let concept=Object.hasOwn(concepts,requestedConcept)?requestedConcept:'current',selected=null;
const viewport=$('#viewport'),hotspots=$('#hotspots');
const embedded = window.parent !== window && params.get('view') !== 'expanded';
if (embedded) {
  viewport.setAttribute('aria-label', '3D booth. Drag or use arrow keys to rotate. Use the zoom buttons to zoom and the hotspot buttons to inspect.');
  $('.scene-footer span').textContent = 'Drag to rotate · Use + / − to zoom';
}
const viewportHelp=viewport.getAttribute('aria-label'),orbitHelp=$('.scene-footer span').textContent;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let returnFocus = $('#reset');
const loadImage=src=>new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=src});
const [logo]=await Promise.all([loadImage('assets/logo.png'),document.fonts.ready]);
const logoCanvas=document.createElement('canvas');logoCanvas.width=logo.width;logoCanvas.height=logo.height;logoCanvas.getContext('2d').drawImage(logo,0,0);
// Measure the visible artwork once, keeping every nontransparent logo pixel.
const logoPixels=logoCanvas.getContext('2d').getImageData(0,0,logo.width,logo.height).data;
let logoLeft=logo.width,logoTop=logo.height,logoRight=-1,logoBottom=-1;
for(let y=0;y<logo.height;y++)for(let x=0;x<logo.width;x++){
  if(logoPixels[(y*logo.width+x)*4+3]===0)continue;
  logoLeft=Math.min(logoLeft,x);logoTop=Math.min(logoTop,y);
  logoRight=Math.max(logoRight,x);logoBottom=Math.max(logoBottom,y);
}
const logoBounds=logoRight<0?{x:0,y:0,w:logo.width,h:logo.height}:{x:logoLeft,y:logoTop,w:logoRight-logoLeft+1,h:logoBottom-logoTop+1};
function drawBannerLogo(ctx,width,height){
  const padding=18,scale=Math.min((width-2*padding)/logoBounds.w,(height-2*padding)/logoBounds.h);
  const drawWidth=logoBounds.w*scale,drawHeight=logoBounds.h*scale;
  ctx.drawImage(logo,logoBounds.x,logoBounds.y,logoBounds.w,logoBounds.h,(width-drawWidth)/2,(height-drawHeight)/2,drawWidth,drawHeight);
}
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(39,1,.1,60);camera.position.set(5.1,3.8,6.6);
let renderer;
try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true})}catch(e){$('#loading').textContent='The 3D view needs WebGL. Enable hardware acceleration in your browser, then reload this page.';throw e}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;viewport.prepend(renderer.domElement);
const controls=new OrbitControls(camera,renderer.domElement);controls.target.set(0,1.38,0);controls.enableDamping=true;controls.dampingFactor=.08;controls.minDistance=3.4;controls.maxDistance=13;controls.maxPolarAngle=Math.PI/2-.035;controls.minPolarAngle=.06;controls.enablePan=false;
if (embedded) {
  // Let the essay scroll over the viewer. Keep drag rotation and the zoom buttons.
  viewport.style.touchAction = 'pan-y';
  renderer.domElement.style.touchAction = 'pan-y';
  viewport.addEventListener('wheel', event => event.stopPropagation(), { capture: true, passive: true });
}
const hemi=new THREE.HemisphereLight(0xd9e4eb,0x737063,1.3);scene.add(hemi);
const key=new THREE.DirectionalLight(0xffe4bc,3);key.position.set(-3,7,5);key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.bias=-.0005;scene.add(key);
const fill=new THREE.DirectionalLight(0x9bb8c0,.8);fill.position.set(5,4,-3);scene.add(fill);
const floor=new THREE.Mesh(new THREE.CylinderGeometry(3.55,3.55,.09,96),new THREE.MeshStandardMaterial({color:0x4c5752,roughness:.95}));floor.position.y=-.08;floor.receiveShadow=true;scene.add(floor);
const grid=new THREE.GridHelper(6,20,0x8c968c,0x717a71);grid.position.y=-.028;grid.material.transparent=true;grid.material.opacity=.12;scene.add(grid);
const booth=new THREE.Group();booth.name='SamosaMan festival booth — schematic, units in meters';scene.add(booth);
let groups={},interactive=[],lightSources=[],emissives=[],hotEls={},cameraGoal=null;
const color={ink:0x20211c,orange:0xeea13d,cream:0xf7f3ea,metal:0xb8beb7};
const mat=(c,opts={})=>new THREE.MeshStandardMaterial({color:c,roughness:.8,...opts});
const materials={black:mat(color.ink),metal:mat(color.metal,{metalness:.65,roughness:.3}),cream:mat(color.cream),orange:mat(color.orange)};
function mesh(geo,m,g,pos){const o=new THREE.Mesh(geo,m);o.castShadow=true;o.receiveShadow=true;if(pos)o.position.set(...pos);g.add(o);return o}
function box(w,h,d,m,g,p){return mesh(new THREE.BoxGeometry(w,h,d),m,g,p)}
function rod(a,b,r,m,g){const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),D=B.clone().sub(A);const o=mesh(new THREE.CylinderGeometry(r,r,D.length(),10),m,g,A.clone().add(B).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),D.normalize());return o}
function group(id){const g=new THREE.Group();g.name=id;g.userData.component=id;booth.add(g);groups[id]=g;return g}
function canvasTexture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t}
function txt(ctx,text,x,y,size,fill='#27261f',font='Oswald',weight=600){ctx.fillStyle=fill;ctx.font=`${weight} ${size}px ${font}, Arial, sans-serif`;ctx.textAlign='center';ctx.fillText(text,x,y)}
function signTexture(kind){const banner=kind==='banner'||kind==='header'&&concept==='current';return canvasTexture(kind==='menu'?480:1200,kind==='menu'?720:banner?Math.round(1200*.9/2.82):300,(c,w,h)=>{
const deep=concept==='deep',dark=deep;c.fillStyle=banner?'#f0a04c':kind==='header'?(dark?'#25251f':'#eea13d'):kind==='menu'?'#f7f3ea':'#20211c';c.fillRect(0,0,w,h);
if(banner){drawBannerLogo(c,w,h);return}
if(kind==='header'){
c.fillStyle='#f7f3ea';c.fillRect(w/2-82,10,164,56);c.drawImage(logo,w/2-63,4,126,71);if(deep){
  c.font='600 190px Oswald, Arial, sans-serif';
  const headlineSize=Math.min(190,190*(w-90)/c.measureText('DEEP FRIED.').width);
  txt(c,'DEEP FRIED.',w/2+5,230,headlineSize,'#a7461b');
  txt(c,'DEEP FRIED.',w/2,225,headlineSize,'#f7f3ea');
  txt(c,'SAMOSAS • BIG CRUNCH. SMALL SPEND.',w/2,270,29,'#eea13d');
}else{txt(c,'SAMOSAS',w/2,225,168,dark?'#f5b755':'#27261f');txt(c,dark?'FOLLOW THE CRUNCH.':'BIG CRUNCH. SMALL SPEND.',w/2,277,34,dark?'#f7f3ea':'#27261f');}}
if(kind==='menu'){
  txt(c,'SamosaMan',w/2,92,72);
  c.fillStyle='#eea13d';c.fillRect(20,126,440,140);
  txt(c,'FESTIVAL',w/2,189,44);txt(c,'MENU',w/2,246,44);
  ['Steak & Cheese','Chicken & Cheese','Spicy Chicken','Traditional Punjabi','Apple Pie'].forEach((label,index)=>{
    c.font='600 38px Oswald, Arial, sans-serif';
    const size=Math.min(38,38*(w-72)/c.measureText(label).width);
    const y=330+index*76;
    txt(c,label,w/2,y,size);
    c.fillStyle='#d9d3c7';c.fillRect(36,y+24,w-72,2);
  });
}
})}
function panel(w,h,texture,g,p,base=color.ink){box(w,h,.028,mat(base),g,p);return mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:texture,roughness:1,side:THREE.DoubleSide}),g,[p[0],p[1],p[2]+.016])}
function smallSign(text,w,h,g,p,bg='#20211c',fg='#f7f3ea'){const t=canvasTexture(600,200,(c,W,H)=>{c.fillStyle=bg;c.fillRect(0,0,W,H);txt(c,text,W/2,129,66,fg)});return panel(w,h,t,g,p)}
function bulb(p,g,r=.021){const material=mat(0xffe7b0,{emissive:0xffc566,emissiveIntensity:2});const b=mesh(new THREE.SphereGeometry(r,10,8),material,g,p);b.castShadow=false;emissives.push(material);return b}
function point(p,intensity,distance,g,c=0xffce81){const l=new THREE.PointLight(c,intensity,distance,2);l.position.set(...p);g.add(l);lightSources.push({l,intensity});return l}
function roofGeometry(){const pts=[[-1.53,2.3,1.53],[1.53,2.3,1.53],[1.53,2.3,-1.53],[-1.53,2.3,-1.53],[0,3.02,0]];const vs=[];for(let i=0;i<4;i++)[pts[i],pts[(i+1)%4],pts[4]].forEach(p=>vs.push(...p));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vs,3));g.computeVertexNormals();return g}
function fabric(w,h,g,p){const geo=new THREE.PlaneGeometry(w,h,72,1);const a=geo.attributes.position;for(let i=0;i<a.count;i++)a.setZ(i,Math.sin(a.getX(i)*55)*.018);geo.computeVertexNormals();return mesh(geo,mat(0x171a17,{side:THREE.DoubleSide}),g,p)}
function panOutline(width, depth, radius) {
  const shape = new THREE.Shape();
  const left = -width / 2, right = width / 2;
  const front = -depth / 2, back = depth / 2;
  shape.moveTo(left + radius, front);
  shape.lineTo(right - radius, front);
  shape.quadraticCurveTo(right, front, right, front + radius);
  shape.lineTo(right, back - radius);
  shape.quadraticCurveTo(right, back, right - radius, back);
  shape.lineTo(left + radius, back);
  shape.quadraticCurveTo(left, back, left, back - radius);
  shape.lineTo(left, front + radius);
  shape.quadraticCurveTo(left, front, left + radius, front);
  return shape;
}

function foilPanGeometry() {
  // Sloping, ribbed walls finish in a rolled foil lip. Dimensions are estimated.
  const profiles = [
    { width: .27, depth: .45, height: .108, rib: 0 },
    { width: .278, depth: .458, height: .118, rib: .0018 },
    { width: .328, depth: .508, height: .184, rib: .0018 },
    { width: .338, depth: .518, height: .194, rib: 0 },
    { width: .350, depth: .530, height: .197, rib: 0 },
    { width: .354, depth: .534, height: .193, rib: 0 },
    { width: .344, depth: .524, height: .189, rib: 0 },
  ];
  const segments = 256;
  const positions = [], indices = [];
  profiles.forEach(profile => {
    const points = panOutline(profile.width, profile.depth, .028).getSpacedPoints(segments);
    points.slice(0, segments).forEach((point, index) => {
      const rib = Math.cos(index * Math.PI / 2) * profile.rib;
      const direction = point.clone().normalize();
      positions.push(point.x + direction.x * rib, profile.height, point.y + direction.y * rib);
    });
  });
  for (let ring = 0; ring < profiles.length - 1; ring++) {
    for (let index = 0; index < segments; index++) {
      const next = (index + 1) % segments;
      const lower = ring * segments + index;
      const lowerNext = ring * segments + next;
      const upper = lower + segments;
      const upperNext = lowerNext + segments;
      indices.push(lower, lowerNext, upper, lowerNext, upperNext, upper);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function addServingTrays(counter) {
  const foil = mat(0xd9dcdd, { metalness: .55, roughness: .34, side: THREE.DoubleSide });
  const panGeometry = foilPanGeometry();
  const floorGeometry = new THREE.ShapeGeometry(panOutline(.27, .45, .028), 8);
  floorGeometry.rotateX(-Math.PI / 2);
  const pastry = new THREE.Shape();
  pastry.moveTo(-.052, -.043);
  pastry.lineTo(.052, -.043);
  pastry.lineTo(0, .06);
  pastry.closePath();
  const pastryGeometry = new THREE.ExtrudeGeometry(pastry, {
    depth: .04, bevelEnabled: true, bevelThickness: .018,
    bevelSize: .007, bevelSegments: 2, steps: 1,
  });
  pastryGeometry.rotateX(-Math.PI / 2);
  pastryGeometry.translate(0, .018, 0);
  const pastryMaterials = [0xd99a36, 0xe4ac4c, 0xce8c2e].map(color => mat(color, { roughness: .88 }));
  const pieces = [
    [-.060, -.145, .15], [.058, -.12, -.20],
    [-.062, -.005, -.25], [.058, .015, .30],
    [-.060, .140, .12], [.054, .145, -.30],
  ];
  for (let index = 0; index < 5; index++) {
    const tray = new THREE.Group();
    tray.name = `Foil serving tray ${index + 1}`;
    tray.position.set(-.86 + index * .43, .815, 1.03);
    counter.add(tray);
    // The black supports and small feet follow the reference photograph.
    box(.366, .094, .550, materials.black, tray, [0, .061, 0]);
    for (const x of [-.14, .14]) {
      for (const z of [-.22, .22]) box(.045, .014, .055, materials.black, tray, [x, .007, z]);
    }
    for (const z of [-.292, .292]) box(.19, .020, .046, materials.black, tray, [0, .105, z]);
    mesh(panGeometry, foil, tray);
    mesh(floorGeometry, foil, tray, [0, .109, 0]);
    pieces.forEach(([x, z, angle], pieceIndex) => {
      const samosa = mesh(pastryGeometry, pastryMaterials[(index + pieceIndex) % pastryMaterials.length], tray, [x, .112, z]);
      samosa.name = 'Samosa';
      samosa.rotation.y = angle;
    });
    smallSign(['PJB', 'SCH', 'CHC', 'STC', 'APP'][index], .15, .055, counter, [tray.position.x, .82, 1.47], '#eea13d', '#27261f');
  }
}

function serviceMenuTexture(dark = false) {
  return canvasTexture(480, 720, (context, width, height) => {
    context.fillStyle = dark ? '#161b18' : '#f7f3ea';
    context.fillRect(0, 0, width, height);
    ['Samosas', 'Mango Juice', 'Signature Salsa'].forEach((label, index) => {
      const y = 145 + index * 220;
      context.font = '600 64px Oswald, Arial, sans-serif';
      const size = Math.min(64, 64 * (width - 48) / context.measureText(label).width);
      txt(context, label, width / 2, y, size, dark ? '#ede5b9' : '#27261f');
      context.fillStyle = dark ? '#a8ad96' : '#eea13d';
      context.fillRect(24, y + 50, width - 48, 3);
    });
  });
}

function addTopSigns(header, lighting) {
  const marquee = concept === 'deep';
  const width = marquee ? 3.048 : 2.82;
  const height = marquee ? .762 : .9;
  const centerY = marquee ? 2.77 : 2.72;
  const bannerY = centerY + height / 2 + .08 + .45;
  const headerTexture = signTexture('header');
  const bannerTexture = marquee ? signTexture('banner') : null;
  // The shared corner posts are conceptual, not fabrication details.
  if (marquee) {
    for (const x of [-1.55, 1.55]) for (const z of [-1.55, 1.55]) {
      rod([x, 1.9, z], [x, bannerY + .48, z], .028, materials.metal, header);
    }
  } else {
    for (const x of [-1.48, 1.48]) rod([x, 1.9, 1.55], [x, 3.19, 1.55], .016, materials.metal, header);
  }
  const bulbPositions = [];
  for (const y of [2.423, 3.12]) for (let x = -1.45; x <= 1.46; x += .145) bulbPositions.push([x, y, 1.622]);
  for (const x of [-1.46, 1.46]) for (let y = 2.55; y < 3.1; y += .15) bulbPositions.push([x, y, 1.622]);
  const bulbGeometry = marquee ? new THREE.SphereGeometry(.018, 10, 8) : null;
  const bulbMaterial = marquee ? mat(0xffe7b0, { emissive: 0xffc566, emissiveIntensity: 2 }) : null;
  if (bulbMaterial) emissives.push(bulbMaterial);
  for (const angle of marquee ? [0, Math.PI / 2, Math.PI, -Math.PI / 2] : [0]) {
    const signs = new THREE.Group();
    signs.rotation.y = angle;
    header.add(signs);
    panel(width, height, headerTexture, signs, [0, centerY, 1.58], marquee ? color.ink : color.orange);
    if (!marquee) continue;
    panel(2.82, .9, bannerTexture, signs, [0, bannerY, 1.58], color.orange);
    for (const x of [-.508, .508]) box(.008, .762, .012, mat(0x626154), signs, [x, 2.77, 1.605]);
    const signLights = new THREE.Group();
    signLights.rotation.y = angle;
    lighting.add(signLights);
    // One draw call per light border keeps the repeated signs light on mobile.
    const bulbs = new THREE.InstancedMesh(bulbGeometry, bulbMaterial, bulbPositions.length);
    const transform = new THREE.Matrix4();
    bulbPositions.forEach((position, index) => bulbs.setMatrixAt(index, transform.makeTranslation(...position)));
    signLights.add(bulbs);
    for (const x of [-1, 1]) {
      const fixture = box(.2, .09, .1, materials.black, signLights, [x, 3.18, 1.73]);
      fixture.rotation.x = .5;
      box(.16, .02, .07, mat(0xfff0cf, { emissive: 0xffd897, emissiveIntensity: 1.2 }), signLights, [x, 3.13, 1.73]);
      point([x, 2.92, 1.95], 22, 2.6, signLights);
    }
  }
}

function addSideWalls(canopy) {
  for (const side of [-1, 1]) {
    const wall = fabric(3, 2.26, canopy, [side * 1.46, 1.15, 0]);
    wall.name = side < 0 ? 'Left fabric wall' : 'Right fabric wall';
    wall.rotation.y = side * Math.PI / 2;
  }
}

function addFrontAwning(canopy) {
  const awning = new THREE.Group();
  awning.name = 'Front serving awning';
  canopy.add(awning);
  const geometry = new THREE.PlaneGeometry(3.06, 1, 24, 8);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const reach = positions.getY(index) + .5;
    positions.setXYZ(index, x, 2.3 - .25 * reach - .025 * Math.sin(reach * Math.PI), 1.53 + .8 * reach);
  }
  geometry.computeVertexNormals();
  mesh(geometry, mat(0x444a3f, { side: THREE.DoubleSide }), awning);
  fabric(3.06, .16, awning, [0, 1.97, 2.33]);
  rod([-1.53, 2.05, 2.33], [1.53, 2.05, 2.33], .018, materials.metal, awning);
  for (const x of [-1.48, 1.48]) {
    rod([x, 2.28, 1.5], [x, 2.05, 2.33], .016, materials.metal, awning);
    rod([x, 1.62, 1.5], [x, 2.05, 2.33], .012, materials.metal, awning);
  }
}

function clearBooth(){booth.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.isMesh){o.geometry.dispose();const a=Array.isArray(o.material)?o.material:[o.material];a.forEach(m=>{if(!Object.values(materials).includes(m)){m.map?.dispose();m.dispose()}})}if(o.isSprite){o.material.map?.dispose();o.material.dispose()}});booth.clear();groups={};interactive=[];lightSources=[];emissives=[];}
function buildBooth(){clearBooth();
const marquee=concept==='deep';
const frame=group('frame'),canopy=group('canopy'),header=group('header'),counter=group('counter'),menu=group('menu'),lighting=group('lighting'),moment=group('moment');
for(const x of [-1.5,1.5])for(const z of [-1.5,1.5]){rod([x,.02,z],[x,2.3,z],.025,materials.metal,frame);box(.18,.04,.18,materials.metal,frame,[x,.02,z]);box(.2,.25,.2,materials.black,frame,[x,.145,z]);rod([x,2.3,z],[0,3.02,0],.014,materials.metal,frame)}
for(const z of [-1.5,1.5]){rod([-1.5,2.28,z],[1.5,2.28,z],.018,materials.metal,frame);for(let i=0;i<3;i++){const x=-1.5+i;rod([x,2.28,z],[x+1,1.99,z],.008,materials.metal,frame);rod([x,1.99,z],[x+1,2.28,z],.008,materials.metal,frame)}}
for(const x of [-1.5,1.5]){rod([x,2.28,-1.5],[x,2.28,1.5],.018,materials.metal,frame);rod([x,2.28,-1.5],[x,2.02,0],.009,materials.metal,frame);rod([x,2.02,0],[x,2.28,1.5],.009,materials.metal,frame)}
mesh(roofGeometry(),mat(concept==='current'?0x666850:0x444a3f,{side:THREE.DoubleSide}),canopy);fabric(3,2.2,canopy,[0,1.12,-1.5]);box(3.07,.18,.03,mat(0x525a48),canopy,[0,2.25,1.53]);
addTopSigns(header, lighting);
if(marquee){addSideWalls(canopy);addFrontAwning(canopy);}
box(2.438,.07,.762,materials.metal,counter,[0,.78,1.07]);fabric(2.438,.74,counter,[0,.39,1.455]);for(const x of [-1.219,1.219]){const s=fabric(.762,.74,counter,[x,.39,1.08]);s.rotation.y=Math.PI/2}
for(const x of [-1.1,1.1])for(const z of [.8,1.3])rod([x,.03,z],[x,.74,z],.018,materials.metal,counter);
if(concept!=='current')box(2.4,.5,.028,materials.black,counter,[0,.43,1.48]);
addServingTrays(counter);
// Leave space at the ends of the tray row for payment and sauces.
box(.14, .15, .08, materials.black, counter, [-1.14, .895, 1.25]);
box(.14, .025, .10, materials.metal, counter, [-1.14, .83, 1.27]);
for (let index = 0; index < 3; index++) {
  const z = .94 + index * .09;
  mesh(new THREE.CylinderGeometry(.026, .026, .14, 12), mat(0x9d3f20), counter, [1.13, .89, z]);
  box(.04, .03, .04, materials.black, counter, [1.13, .975, z]);
}
if(concept==='current'){
panel(.46,1.82,signTexture('menu'),menu,[1.24,1.05,1.59],color.orange);
panel(.46,.82,serviceMenuTexture(true),menu,[-1.27,1.72,1.54]);
}else{
panel(.61,.914,serviceMenuTexture(),menu,[-1.18,1.65,1.61],color.cream);
smallSign('← ORDER HERE',.64,.22,counter,[-.94,1.06,1.51]);smallSign('PICK UP HERE →',.64,.22,counter,[.92,1.06,1.51]);
if(marquee){
for(const x of [-1.54,1.54]){const g=new THREE.Group();menu.add(g);smallSign('SAMOSAS',1.2,.37,g,[0,0,0],'#eea13d','#27261f');g.position.set(x,1.56,.85);g.rotation.y=x<0?-Math.PI/2:Math.PI/2;g.rotation.z=Math.PI/2;}
// Leave the marquee concepts’ rear wall clear.
}else smallSign('BRING THE CRUNCH.',1.4,.24,moment,[0,1.63,-1.45],'#27261f','#dcb980');}
// Black rear prep shelf is inferred, intentionally schematic.
box(1.9,.065,.5,materials.black,frame,[0,.78,-1.1]);for(const x of [-.85,.85])rod([x,.02,-1.1],[x,.75,-1.1],.02,materials.metal,frame);
let prev=null;for(let i=0;i<=20;i++){const x=-1.45+i*.145,y=2.19-.14*Math.sin(Math.PI*i/20);const p=[x,y,1.32];if(prev)rod(prev,p,.005,materials.black,lighting);if(i%2===0)bulb([x,y-.045,1.32],lighting);prev=p}
point([-.8,2,1.1],12,3,lighting);point([.8,2,1.1],12,3,lighting);
if(concept!=='current'){
box(1.3,.04,.06,materials.cream,lighting,[0,2.17,.85]);point([0,1.55,.95],10,2.3,lighting,0xfff4df);
if(marquee){rod([-1.2,.13,1.51],[1.2,.13,1.51],.011,mat(0xffd280,{emissive:0xffa944,emissiveIntensity:1.8}),lighting);point([0,.23,1.7],8,2.8,lighting)}}
booth.traverse(o=>{if(o.isMesh){let parent=o.parent;while(parent&&parent!==booth&&!parent.userData.component)parent=parent.parent;o.userData.component=parent?.userData.component;if(['header','menu','lighting','counter','canopy','moment'].includes(o.userData.component))interactive.push(o)}});
applySceneLighting();updateHotspots();}
function applySceneLighting(){
  scene.background=new THREE.Color(0x182424);
  scene.fog=new THREE.Fog(scene.background,17,35);
  hemi.intensity=.65;key.intensity=1.6;fill.intensity=.9;
  floor.material.color.set(0x3b4841);
  lightSources.forEach(({l,intensity})=>l.intensity=intensity);
  emissives.forEach(m=>m.emissiveIntensity=2.6);
}
function select(id, focusCamera = false, trigger = null) {
  selected = id;
  const detailOpen = id !== null;
  controls.enabled = !detailOpen;
  if (detailOpen) {
    // Clear any remaining drag momentum before moving to the detail view.
    const damping = controls.enableDamping;
    controls.enableDamping = false;
    controls.update();
    controls.enableDamping = damping;
  }
  viewport.setAttribute('aria-label', detailOpen
    ? '3D detail view. Use the zoom buttons. Press Escape or click the background to close.'
    : viewportHelp);
  $('.scene-footer span').textContent = detailOpen ? 'View locked · Use + / − to zoom' : orbitHelp;
  if (trigger) returnFocus = trigger;
  // Move focus before hiding the marker that opened the detail.
  if (detailOpen && hotspots.contains(document.activeElement)) {
    $('#reset').focus({ preventScroll: true });
  }
  viewport.dataset.detailOpen = String(detailOpen);
  hotspots.inert = detailOpen;
  hotspots.setAttribute('aria-hidden', String(detailOpen));
  $('#interaction-hint').textContent = detailOpen
    ? 'Press anywhere to close'
    : 'Select + for a closer look.';
  Object.entries(hotEls).forEach(([key, button]) => {
    button.classList.toggle('active', key === id);
    button.setAttribute('aria-pressed', String(key === id));
  });
  if (focusCamera && id) {
    const component = components.find(component => component.id === id);
    const offset = groups[id]?.position || new THREE.Vector3();
    const target = new THREE.Vector3(...component.point).add(offset);
    const viewOffset = id === 'counter'
      ? new THREE.Vector3(.7, 1.7, 3.4)
      : new THREE.Vector3(id === 'canopy' ? 3 : .7, id === 'header' ? 1 : .8, 4);
    viewOffset.multiplyScalar(Math.max(1, .9 / camera.aspect));
    const pos = target.clone().add(viewOffset);
    cameraGoal = { pos, target };
  }
}

function leaveDetail({ restoreFocus = true } = {}) {
  select(null);
  resetCamera();
  if (restoreFocus) {
    updateHotspots();
    const target = returnFocus.getClientRects().length ? returnFocus : $('#reset');
    target.focus({ preventScroll: true });
  }
}

components.forEach((component, index) => {
  const button = document.createElement('button');
  button.className = 'hotspot';
  button.type = 'button';
  button.innerHTML = `<span class="hotspot-marker" aria-hidden="true"><svg viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false"><path d="M6 1v10M1 6h10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg></span><span class="hot-tip" aria-hidden="true">${component.label}</span>`;
  button.style.animationDelay = `${index * 70}ms`;
  button.setAttribute('aria-label', `Inspect ${component.label}`);
  button.setAttribute('aria-controls', 'viewport');
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => select(component.id, true, button));
  button.addEventListener('keydown', event => {
    const offset = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!offset) return;
    event.preventDefault();
    const visible = components.filter(item => hotEls[item.id].style.display !== 'none');
    const next = visible[(visible.indexOf(component) + offset + visible.length) % visible.length];
    select(next.id, true, hotEls[next.id]);
  });
  hotspots.append(button);
  hotEls[component.id] = button;

});

$('#explore').addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !selected) return;
  event.preventDefault();
  leaveDetail();
});

function updateHotspots(){const width=viewport.clientWidth,height=viewport.clientHeight;const viewDir=camera.position.clone().sub(controls.target).normalize();for(const c of components){const el=hotEls[c.id],pos=new THREE.Vector3(...c.point);if(groups[c.id])pos.add(groups[c.id].position);const projected=pos.clone().project(camera);const visible=groups[c.id]?.visible!==false&&projected.z<1&&projected.z>-1&&Math.abs(projected.x)<.96&&Math.abs(projected.y)<.9&&viewDir.z>-.35;el.style.display=visible?'grid':'none';el.style.left=(projected.x*.5+.5)*width+'px';el.style.top=(-projected.y*.5+.5)*height+'px'}}
function updateConcept() {
  const currentConcept = concepts[concept];
  const link = new URL(location.href);
  link.searchParams.set('concept', concept);
  history.replaceState(null, '', link);
  $('#mode-caption').textContent = currentConcept.caption;
  const deepActive = concept === 'deep';
  $('#concept-toggle').setAttribute('aria-pressed', String(deepActive));
  $('#concept-toggle').title = deepActive ? 'Switch to existing booth' : 'Switch to Deep fried';
  buildBooth();
  select(null);
}
function resetCamera(){
  // Leave room for the stacked signs and keep both concepts in the same frame.
  const aspect=viewport.clientWidth/viewport.clientHeight;
  const distance=Math.max(1,1.12/aspect);
  const target=new THREE.Vector3(0,1.75,0);
  const pos=target.clone().add(new THREE.Vector3(5.5,2.6,7.1).multiplyScalar(distance));
  controls.maxDistance=Math.max(13,pos.distanceTo(target)*1.5);
  cameraGoal={pos,target};
}
$('#concept-toggle').onclick=()=>{
  cameraGoal=null;
  concept=concept==='current'?'deep':'current';
  updateConcept();
};
$('#zoom-in').onclick=()=>{camera.position.lerp(controls.target,.12);cameraGoal=null};
$('#zoom-out').onclick=()=>{camera.position.sub(controls.target).multiplyScalar(1.15).add(controls.target);cameraGoal=null};
$('#reset').onclick=()=>{select(null);resetCamera()};
controls.addEventListener('start',()=>{cameraGoal=null});
// Match the website: close only after a complete background click or tap.
// Keeping the markers inert through pointerup prevents a close tap reopening one.
const isControl = target => target.closest('button,a,input,label,select,textarea,summary,[role="button"],[role="link"],[contenteditable],dialog');
let backgroundPress = null;
document.addEventListener('pointerdown', event => {
  backgroundPress = null;
  if (!event.isPrimary || event.button !== 0 || isControl(event.target)) return;
  backgroundPress = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    detailOpen: selected !== null,
    ready: false,
  };
}, { passive: true });
document.addEventListener('pointermove', event => {
  if (backgroundPress?.id === event.pointerId && Math.hypot(event.clientX - backgroundPress.x, event.clientY - backgroundPress.y) > 10) {
    backgroundPress = null;
  }
}, { passive: true });
document.addEventListener('pointerup', event => {
  if (backgroundPress?.id !== event.pointerId) return;
  if (isControl(event.target) || Math.hypot(event.clientX - backgroundPress.x, event.clientY - backgroundPress.y) > 10) {
    backgroundPress = null;
    return;
  }
  backgroundPress.ready = true;
}, { passive: true });
document.addEventListener('pointercancel', () => { backgroundPress = null; }, { passive: true });
document.addEventListener('click', event => {
  const press = backgroundPress;
  backgroundPress = null;
  if (!press?.ready || isControl(event.target)) return;
  if (press.detailOpen) {
    if (selected) leaveDetail({ restoreFocus: false });
    return;
  }
  if (event.target !== renderer.domElement || selected) return;
  const bounds = renderer.domElement.getBoundingClientRect();
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2(
    (event.clientX - bounds.left) / bounds.width * 2 - 1,
    -(event.clientY - bounds.top) / bounds.height * 2 + 1,
  ), camera);
  const hits = ray.intersectObjects(interactive).filter(hit => {
    let parent = hit.object;
    while (parent) {
      if (!parent.visible) return false;
      parent = parent.parent;
    }
    return true;
  });
  if (hits[0]) select(hits[0].object.userData.component, true, $('#reset'));
});
viewport.addEventListener('keydown',e=>{if(e.target!==viewport)return;if(!selected&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();const d=camera.position.clone().sub(controls.target);d.applyAxisAngle(new THREE.Vector3(0,1,0),e.key==='ArrowLeft'?-.15:.15);camera.position.copy(controls.target).add(d);cameraGoal=null}if(e.key==='+'||e.key==='=')$('#zoom-in').click();if(e.key==='-')$('#zoom-out').click()});
new ResizeObserver(()=>{const w=viewport.clientWidth,h=viewport.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();if(selected)select(selected,true);else resetCamera()}).observe(viewport);
function animate(){requestAnimationFrame(animate);if(cameraGoal){const step=reducedMotion.matches?1:.09;camera.position.lerp(cameraGoal.pos,step);controls.target.lerp(cameraGoal.target,step);if(camera.position.distanceTo(cameraGoal.pos)<.008)cameraGoal=null}controls.update();updateHotspots();renderer.render(scene,camera)}
updateConcept();resetCamera();camera.position.copy(cameraGoal.pos);controls.target.copy(cameraGoal.target);cameraGoal=null;$('#loading').hidden=true;animate();
