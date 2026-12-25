// The scroll journey: the name breaks into cubes that build one shape per section.
// Scroll picks the shape; time moves the cubes, so a build never flashes past.
// Only the name's own break-up follows the scroll, and it is held to the same pace.
// The canvas loop in splash.template.html drives it.
import {SHAPES,CITY_STEP} from './shapes.js'
import {FLAT,TOWER,TILE,ROW,SHADES,FACES as BLUES,chart} from './activity-chart'

const STOPS=[['home','name'],['work','laptop'],['archive','cloud'],['experience','stairs'],['analytics','activity'],
  ['recognition','trophy'],['leadership','flag'],['about','bust'],['closing','city']]
const [NAME,LAPTOP,CLOUD]=[0,1,2]
// Only cells that can be seen, ordered far to near and bottom to top. The figure turns,
// so it keeps every cell with an open face; the others lose all that sit behind another.
const CELLS=Object.fromEntries(Object.entries({...SHAPES,bust:SHAPES.bust||SHAPES.monogram}).map(([name,cells])=>{
  const taken=new Set(cells.map(([x,y,z])=>x+','+y+','+z)), has=(x,y,z)=>taken.has(x+','+y+','+z)
  const reach=Math.max(...cells.flatMap(([x,y,z])=>[x,y,z])), level=name.startsWith('activity')
  const seen=([x,y,z])=>{
    if(level) return true
    if(has(x+1,y,z) && has(x,y+1,z) && has(x,y,z+1)) return false
    if(name!=='bust') for(let n=1;n<=reach;n++) if(has(x+n,y+n,z+n)) return false
    return true
  }
  const row=p=>Math.floor(p[0]/ROW)
  const depth=level ? (p,q)=>row(p)-row(q) || p[1]-q[1] || p[0]-q[0] || p[2]-q[2] : (p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2]
  return [name,cells.filter(seen).sort(depth)]
}))
const MOST=Math.max(...Object.entries(CELLS).map(([name,cells])=>name==='city' ? 0 : cells.length))
const FACES=[['#fffef6','#f7f5eb','#c4c1b7'],['#2a2a28','#111','#000'],['#1f3bff','#1025ad','#07135c'], // top, front, side
  ...BLUES.map((sides,n)=>[SHADES[n+1],...sides])]           // the commit chart's own blues
const EDGE=['#101010','#4a4a45','#050d40','#101010','#101010','#101010','#101010']
const BUILD=1850, DRIFT=2600 // ms for a whole build, and for the commit chart's calmer one
const TRAVEL=.55             // share of a build that one cube spends moving
const TURN=12*Math.PI/180    // furthest the figure turns with the mouse
const BENDS=12               // steps between the isometric cube, the chart's towers and its flat squares
// How much work each quality level does: canvas pixel ratio, share of cubes that travel,
// whether spare cubes travel too (a shape has fewer cells than there are cubes), ms
// between redraws of the drifting field (0 = still), and how fast it drifts.
const LEVELS=[{ratio:2,share:1,spare:true,beat:33,pace:1},{ratio:1.5,share:.7,spare:true,beat:50,pace:.6},
  {ratio:1,share:.7,spare:false,beat:0,pace:0},{ratio:1,share:.38,spare:false,beat:0,pace:0}]
const BURST=new Path2D('M0-165 22-83 112-176 64-80 238-131 103-45 292-31 83 2 265 96 93 53 153 157 39 85 12 187-13 91-88 149-43 37-132 8-47-17-104-111-19-63Z')
const FLASH=new Path2D('M-12-95 27-75 83-126 64-54 187-97 80-22 212-22 63 8 167 68 73 49 112 135 33 78 4 140-14 63-65 90-29 16-93-5-29-18-70-80-10-44Z')

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ease=t=>t*t*t*(10-15*t+6*t*t)      // starts and stops without a jerk
const carry=t=>t*(1-t)**3*(1+3*t)        // lets a cube keep the speed it already had
const wrap=(v,n)=>((v%n)+n)%n
const {sin,cos,PI,round,abs}=Math
function seeded(seed) {
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
const find=id=>document.getElementById(id)

let env, N=0, stops=[], ready=false
let from=0, to=0, clock=0, tied=true, speed=0, wornAt=0   // tied: the name's break-up, which follows the scroll
let seen=null, way=0, turnAt=0, flow=0, turn=0, impacts=0, hit=null
let armed=STOPS.map(()=>true)
let deep=false, redraw=false   // deep: the commit chart stands as towers

/* ───────── quality ───────── */
const {hardwareConcurrency:cores=8,deviceMemory:memory=8,connection}=navigator
const pixels=screen.width*screen.height*Math.min(devicePixelRatio||1,2)**2
let quality=Math.min(3,Math.max(cores<=2 || memory<=2 ? 2 : cores<=4 || memory<=4 ? 1 : 0,connection?.saveData ? 1 : 0)+
  Number(cores<=4 && pixels>5e6))
let times=[], quiet=0
// Slow frames step the quality down. It never steps back up, so it cannot flicker.
function watch(dt,active) {
  if(!active || dt>400) {quiet=2;return}
  if(quiet-->0 || quality===LEVELS.length-1) return
  times.push(dt)
  if(times.length<24 && times.reduce((a,b)=>a+b)<700) return
  const median=times.sort((a,b)=>a-b)[times.length>>1]
  times=[]
  if(median<=22) return
  quality=Math.min(LEVELS.length-1,quality+(median>45 ? 2 : 1))
  pick()   // cubes already in the air finish their flight
}

/* ───────── cube sprites ───────── */
// a = half the cube's width in device pixels. Whole numbers keep settled cubes seamless.
// bend = 0 for the isometric cube, 1 for a cube in the chart's towers, 2 for a flat square.
// All sprites share a few large sheets: a canvas of its own for each took far longer to make.
const sprites=new Map(), SHEET=1024
let sheet=null
function place(w,h) {
  if(sheet && sheet.x+w>SHEET) Object.assign(sheet,{x:0,y:sheet.y+sheet.row,row:0})
  if(!sheet || sheet.y+h>SHEET) {
    const canvas=Object.assign(document.createElement('canvas'),{width:SHEET,height:SHEET})
    sheet={canvas,pen:canvas.getContext('2d'),x:0,y:0,row:0}
  }
  const spot={image:sheet.canvas,pen:sheet.pen,left:sheet.x,top:sheet.y}
  sheet.x+=w
  sheet.row=Math.max(sheet.row,h)
  return spot
}
const rise=a=>[Math.max(1,round(a*.577)),Math.max(1,round(a*1.155))]
function sprite(tone,a,angle=0,bend=0) {
  const key=(((angle+30)*32+round(bend*BENDS))*8+tone)*65536+round(a*64)
  let art=sprites.get(key)
  if(art) return art
  const [b,h]=rise(a), r=angle*PI/180, c=cos(r), s=sin(r), k=round(bend*BENDS)/BENDS
  const tilt=(iso,tower,flat)=>iso.map((v,n)=>k<=1 ? v+(tower[n]*2*a-v)*k : (tower[n]+(flat[n]-tower[n])*(k-1))*2*a)
  const x=tilt([(c-s)*a,(c+s)*b],TOWER.x,FLAT.x), y=tilt([-(c+s)*a,(c-s)*b],TOWER.y,FLAT.y)
  const up=tilt([0,-h],[0,-TOWER.z],[0,-FLAT.z])
  const half=Math.ceil(a*1.45)+2, tall=Math.ceil(a*1.85)+3
  const {image,pen,left,top}=place(half*2,tall*2)
  pen.setTransform(1,0,0,1,left+half-(x[0]+y[0]+up[0])/2,top+tall-(x[1]+y[1]+up[1])/2)
  const lined=a>=(k ? 2.4 : 4)*env.DPR
  pen.lineJoin='round'
  pen.lineWidth=lined ? Math.max(k ? .7 : 1,a*.09) : .6
  // Each face is a corner and the two sides that leave it.
  const face=(fill,o,p,q)=>{
    pen.beginPath()
    pen.moveTo(o[0],o[1])
    pen.lineTo(o[0]+p[0],o[1]+p[1])
    pen.lineTo(o[0]+p[0]+q[0],o[1]+p[1]+q[1])
    pen.lineTo(o[0]+q[0],o[1]+q[1])
    pen.closePath()
    pen.fillStyle=fill
    pen.strokeStyle=lined ? EDGE[tone] : fill
    pen.fill()
    pen.stroke()
  }
  face(FACES[tone][2],x,y,up)
  face(FACES[tone][1],y,x,up)
  face(FACES[tone][0],up,x,y)
  art={image,left,top,half,tall,a}
  sprites.set(key,art)
  return art
}

/* ───────── where every cube belongs in every shape ───────── */
const table=()=>({X:new Float32Array(N),Y:new Float32Array(N),A:new Float32Array(N),T:new Uint8Array(N),
  O:new Float32Array(N).fill(1),wait:new Float32Array(N),twin:new Uint8Array(N),count:N,bend:0,
  order:Uint16Array.from({length:N},(_,i)=>i)})
// Shapes with fewer cells than cubes share them. Only the first cube of a cell is drawn at rest.
function share(stop,count) {
  let n=0
  stop.count=count
  for(let cell=0;cell<count;cell++) for(let i=cell;i<N;i+=count) {
    stop.order[n++]=i
    stop.twin[i]=Number(i>=count)
  }
}
const tint=v=>v<.42 ? 0 : v<.86 ? 1 : 2

function nameStop(stop) {
  const {name,DPR}=env, rand=seeded(11)
  const leave=new Float32Array(name.grains.length), blocks=new Map()
  // Grains two by two make one cube, about the size it leaves the letters with.
  const size=(name.step||2)*2
  name.grains.forEach(([x,y],k)=>{
    const key=Math.floor((y-name.top)/size)*4096+Math.floor((x-name.left)/size)
    if(!blocks.has(key)) blocks.set(key,[])
    blocks.get(key).push(k)
  })
  const list=[...blocks.values()]
  for(let i=list.length-1;i>0;i--) {
    const j=Math.floor(rand()*(i+1))
    const swap=list[i]; list[i]=list[j]; list[j]=swap
  }
  const {wait}=stops[LAPTOP]
  for(let i=0;i<N;i++) {
    const block=list.length && list[i%list.length].map(k=>name.grains[k])
    const mid=axis=>block.reduce((sum,g)=>sum+g[axis],0)/block.length+size/4
    stop.X[i]=(block ? mid(0) : name.left+rand()*name.width)*DPR
    stop.Y[i]=(block ? mid(1) : name.top+rand()*name.height)*DPR
    stop.A[i]=Math.max(1,size/2*DPR)
    stop.T[i]=1
  }
  // A grain goes when its cube sets off.
  list.forEach((block,b)=>block.forEach(k=>{leave[k]=wait[b%N]}))
  stop.box={x:name.left,y:name.top,width:name.width,height:name.height}
  return leave
}

function cloudStop(stop) {
  const {W,H,DPR,small}=env, rand=seeded(23), band=small ? W*.07 : W*.072
  stop.fixed=true
  stop.lag=new Float32Array(N)
  for(let i=0;i<N;i++) {
    stop.X[i]=(W+6-band*1.15*rand()**1.5)*DPR
    stop.Y[i]=rand()*(H+80)*DPR
    stop.A[i]=(small ? 1.5+rand()*1.5 : 1.8+rand()*rand()*4.5)*DPR
    stop.T[i]=tint(rand())
    stop.O[i]=rand()<(small ? .84 : .8) ? 0 : .16+rand()*.3
    stop.lag[i]=.06+rand()*.22
    stop.wait[i]=rand()**.8
  }
  stop.box={x:W-band,y:0,width:band,height:H}
}

function shapeStop(stop,name) {
  const {DPR,small}=env, rand=seeded(name.length*97), {box}=stop
  const cells=stop.cells || CELLS[name]
  let l=1/0,r=-1/0,t=1/0,b=-1/0,low=1/0,high=-1/0
  const span=[1/0,-1/0,1/0,-1/0]
  for(const [x,y,z] of cells) {
    l=Math.min(l,x-y-1); r=Math.max(r,x-y+1)
    t=Math.min(t,(x+y)*.577-(z+1)*1.155); b=Math.max(b,(x+y+2)*.577-z*1.155)
    low=Math.min(low,z); high=Math.max(high,z)
    span[0]=Math.min(span[0],x); span[1]=Math.max(span[1],x)
    span[2]=Math.min(span[2],y); span[3]=Math.max(span[3],y)
  }
  const room=name==='bust' ? .94 : 1 // space to turn in
  const a=stop.a || clamp(Math.floor(Math.min(box.width*room/(r-l),box.height*room/(b-t))*DPR),2,16*DPR)
  const [d,h]=rise(a)
  // Rounded steps add up over a wide shape, so measure its height again with them.
  t=Math.min(...cells.map(([x,y,z])=>(x+y)*d-(z+1)*h)); b=Math.max(...cells.map(([x,y,z])=>(x+y+2)*d-z*h))
  const left=round((box.x+box.width/2)*DPR-(l+r)/2*a)
  // The city stands on the edge below it; everything else is centred in its room.
  const top=round(name==='city' ? (box.y+box.height)*DPR-b : (box.y+box.height/2)*DPR-(t+b)/2)
  Object.assign(stop,{cells,a,d,h,left,top,mx:(span[0]+span[1])/2,my:(span[2]+span[3])/2,angle:0})
  stop.box={x:(left+l*a)/DPR,y:(top+t)/DPR,width:(r-l)*a/DPR,height:(b-t)/DPR}
  share(stop,cells.length)
  const waits=cells.map(([,,z])=>.62*(z-low)/(high-low||1)+.37*rand())   // built from the ground up
  for(let i=0;i<N;i++) {
    stop.A[i]=a
    stop.T[i]=cells[i%cells.length][3]
    stop.wait[i]=waits[i%cells.length]
  }
  project(stop,0)
}
// Turning about the vertical axis keeps the same three faces in view, so the painting order holds.
function project(stop,angle) {
  const {cells,a,d,h,left,top,mx,my}=stop, c=cos(angle), s=sin(angle)
  stop.angle=angle
  for(let i=0;i<N;i++) {
    const cell=cells[i%cells.length], x=cell[0]-mx, y=cell[1]-my
    const u=x*c-y*s+mx, v=x*s+y*c+my
    stop.X[i]=left+(u-v)*a
    stop.Y[i]=top+(u+v)*d-cell[2]*h+d-h/2
  }
}

// The commit chart fills its box exactly: its hover labels are placed by the same sums.
function chartStop(stop) {
  const {DPR,small}=env, rand=seeded(61), {box}=stop
  const {tile,width}=chart(small ? 26 : 54,deep), cells=CELLS['activity'+(deep ? 'Towers' : '')+(small ? 'Phone' : '')]
  const view=deep ? TOWER : FLAT
  const u=box.width*DPR/width
  Object.assign(stop,{cells,bend:deep ? 1 : 2,pad:.12})
  share(stop,cells.length)
  const waits=cells.map(()=>.99*rand())
  for(let i=0;i<N;i++) {
    const [x,y,z,tone]=cells[i%cells.length], {x:left,y:top}=tile(x*7+y)
    stop.X[i]=round(box.x*DPR+(left+(1+view.y[0])/2*TILE)*u)
    stop.Y[i]=round(box.y*DPR+(top+(view.y[1]/2-(z+.5)*view.z)*TILE)*u)
    stop.A[i]=deep ? u*TILE/2 : round(u*TILE)/2
    stop.T[i]=tone
    stop.wait[i]=waits[i%cells.length]
  }
}
// One large city, repeated only where the page is wider. Phones get a slice of it.
function cityCells() {
  const {W,DPR}=env, a=round(clamp(W/128,4.5,11)*DPR), half=W*DPR/a/2+1, all=CELLS.city
  const across=all.map(([x,y])=>x-y), middle=round((Math.min(...across)+Math.max(...across))/2)
  const cells=[], width=CITY_STEP[0]-CITY_STEP[1], copies=Math.ceil(half/width)
  for(let n=-copies;n<=copies;n++) for(const [x,y,z,tone] of all)
    if(abs(x-y+n*width-middle)<=half) cells.push([x+n*CITY_STEP[0],y+n*CITY_STEP[1],z,tone])
  return {a,cells:cells.sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2])}
}

/* ───────── sections ───────── */
// Offsets ignore the headings' arrival animation.
function roomIn(section) {
  const {W,H,small}=env, edge=W*.075, top=section.offsetTop, bottom=top+section.offsetHeight
  const h2=section.querySelector('h2'), under=h2 ? h2.offsetTop+h2.offsetHeight+16 : top
  if(section.id==='closing') return {x:0,y:bottom-48,width:W,height:48}
  if(section.id==='analytics') {
    const plot=section.querySelector('.gh-plot').getBoundingClientRect()
    return {x:plot.x,y:plot.y+scrollY,width:plot.width,height:plot.height}
  }
  if(section.id==='work') {
    const row=section.querySelector('.project')
    if(small) return {x:edge,y:under-8,width:W-2*edge,height:row.offsetTop-under-8}
    const x=row.offsetLeft+row.offsetWidth+W*.035, end=section.lastElementChild
    return {x,y:h2.offsetTop,width:W-edge-x,height:end.offsetTop+end.offsetHeight-h2.offsetTop}
  }
  const roles=section.querySelector('.roles')
  if(small && roles) return {x:edge,y:under-8,width:W-2*edge,height:roles.offsetTop-under-8}
  if(section.id==='about') {
    if(small) return {x:edge,y:under-8,width:W-2*edge,height:h2.nextElementSibling.offsetTop-under-8}
    const y=top+100
    return {x:W*.6,y,width:W*.4-edge,height:section.querySelector('footer').offsetTop-y}
  }
  return {x:small ? edge : W*.5,y:under,width:small ? W-2*edge : W*.5-edge,height:bottom-24-under}
}

function layout() {
  if(!env) return
  const {H}=env, sections=STOPS.map(([id])=>find(id))
  ready=sections[LAPTOP].offsetHeight>0 && !!find('analytics').querySelector('.gh-plot')
  stops=STOPS.map(()=>table())
  cloudStop(stops[CLOUD])
  STOPS.forEach(([,name],k)=>{
    const stop=stops[k], section=sections[k]
    if(name==='name' || name==='cloud') return
    stop.box=ready ? roomIn(section) : {x:0,y:0,width:100,height:100}
    if(name==='activity') return chartStop(stop)
    if(name==='city') Object.assign(stop,env.city)
    shapeStop(stop,name)
  })
  const leave=nameStop(stops[NAME])
  if(!ready) return leave
  // A shape is wanted as its section comes in: from below on the way down, from above on
  // the way up. The shape before it first gets to pass the upper part of the window.
  STOPS.forEach((_,k)=>{
    const stop=stops[k], section=sections[k], top=section.offsetTop, before=stops[k-1]?.box
    const latest=top+section.offsetHeight/2-H*.6
    stop.down=Math.min(latest,Math.max(top-.74*H,k>CLOUD+1 ? before.y+before.height/2-.3*H : 0))
    stop.up=Math.min(latest,stop.down+.26*H)
  })
  return leave
}

let height=0
new ResizeObserver(()=>{
  const site=find('site').offsetHeight
  if(site===height) return
  height=site
  layout()
}).observe(find('site'))

/* ───────── the cubes in flight ───────── */
// HOME: the shape a waiting cube rests in, -1 once it is under way. B and E: when it leaves
// and lands, in build time. The rest is where it left from, and where it was last drawn.
let HOME, B, E, GOES, SET, X0, Y0, VX, VY, S0, O0, M0, T0, K, G0, PX, PY, WX, WY, PS, PO, PM
function crew() {
  HOME=new Int8Array(N); GOES=new Uint8Array(N); SET=new Uint8Array(N); T0=new Uint8Array(N)
  ;[B,E,X0,Y0,VX,VY,S0,O0,M0,K,G0,PX,PY,WX,WY,PS,PO,PM]=Array.from({length:18},()=>new Float32Array(N))
}
const progress=i=>clock>=E[i] ? 1 : clock<=B[i] ? 0 : (clock-B[i])/(E[i]-B[i])
const span=()=>STOPS[to][1]==='activity' ? DRIFT : BUILD
// On lighter levels an even share of the cubes travels; the rest shrink away and grow in place.
const crowd=()=>LEVELS[quality].spare ? N : Math.min(N,MOST)
const flying=i=>SET[i] || (tied && clock>B[i] && clock<E[i])
const pick=()=>{for(let i=0;i<N;i++) if(!flying(i)) GOES[i]=Number(i<crowd() && i*.618034%1<LEVELS[quality].share)}

function tie(at) {
  const {wait}=stops[LAPTOP]
  from=NAME; to=LAPTOP; tied=true; clock=at; speed=0
  SET.fill(0)
  pick()
  for(let i=0;i<N;i++) {B[i]=wait[i]*(1-TRAVEL);E[i]=B[i]+TRAVEL}
}
// Show shape k finished, at once.
function show(k,broken) {
  if(k<=LAPTOP) return tie(broken)
  from=k-1; to=k; tied=false; clock=1; wornAt=1
  HOME.fill(k); B.fill(0); E.fill(0)
}
// Send every cube to shape k from wherever it is now.
function build(k) {
  const next=stops[k], {wait}=k===NAME ? stops[LAPTOP] : next
  wornAt=k>LAPTOP ? 1 : wear()
  for(let i=0;i<N;i++) {
    const p=progress(i)
    if(p>=1) HOME[i]=to
    else if(tied) HOME[i]=p>0 ? -1 : NAME
    else if(p>0) HOME[i]=-1
  }
  from=to; to=k; tied=false; clock=0
  SET.fill(0)
  pick()
  for(let i=0;i<N;i++) {
    const w=k===NAME ? 1-wait[i] : wait[i]
    B[i]=E[i]=0
    if(HOME[i]===k) continue
    E[i]=TRAVEL+w*(1-TRAVEL)
    if(HOME[i]>=0) B[i]=HOME[i]===NAME && wornAt<1 ? Math.min(w,(w-wornAt)/(1-wornAt))*(1-TRAVEL) : E[i]-TRAVEL
    else {
      // Cubes already moving keep their speed and turn towards the new shape.
      X0[i]=PX[i]; Y0[i]=PY[i]; VX[i]=WX[i]; VY[i]=WY[i]; S0[i]=PS[i]; O0[i]=PO[i]; M0[i]=PM[i]
      SET[i]=1
      settleStart(i)
    }
  }
}
// Turn the commit chart between squares and towers. Its cubes fly from one to the other.
function stand(on) {
  if(on===deep) return
  deep=on
  redraw=true
  window.wakeScene?.()
  const k=STOPS.findIndex(([,name])=>name==='activity'), old=stops[k]
  if(!ready) return
  const next=stops[k]=Object.assign(table(),{box:old.box,down:old.down,up:old.up})
  chartStop(next)
  if(to!==k || env.calm) return
  for(let i=0;i<N;i++) {
    const p=progress(i)
    if(p>=1 || (p<=0 && HOME[i]===k)) {
      PX[i]=placeX(old,i); PY[i]=placeY(old,i); PS[i]=old.A[i]; PO[i]=1; PM[i]=old.bend; T0[i]=old.T[i]
      WX[i]=WY[i]=0
    } else if(p<=0) continue   // still waiting in the shape before
    HOME[i]=-1
  }
  clock=0
  pick()
  for(let i=0;i<N;i++) {
    E[i]=TRAVEL+next.wait[i]*(1-TRAVEL)
    B[i]=HOME[i]<0 ? 0 : E[i]-TRAVEL
    SET[i]=Number(HOME[i]<0)
    if(!SET[i]) continue
    X0[i]=PX[i]; Y0[i]=PY[i]; VX[i]=WX[i]; VY[i]=WY[i]; S0[i]=PS[i]; O0[i]=PO[i]; M0[i]=PM[i]
    settleStart(i)
  }
}
// Cubes that are out of sight start from just outside the window, not from far away.
function settleStart(i) {
  const {H,DPR}=env, off=(30+(i*.618%1)*.08*H)*DPR, y=clamp(Y0[i],-off,H*DPR+off)
  const most=1.4*H*DPR/((E[i]-B[i])*span())
  VX[i]=clamp(VX[i],-most,most)
  VY[i]=y===Y0[i] ? clamp(VY[i],-most,most) : 0
  if(GOES[i] && y!==Y0[i]) {
    // Nobody sees this move, and it keeps the cubes clear of the text on the way.
    Y0[i]=y
    X0[i]+=(placeX(stops[to],i)-X0[i])*.6
  }
  G0[i]=scrollY*DPR
  K[i]=stops[to].fixed ? cloudY(stops[to],i,true)-cloudY(stops[to],i,false) : 0
}

// How far the name has come apart, 0 to 1.
function wear() {
  if(!env || env.calm) return 0
  if(tied) return clamp(clock/(1-TRAVEL))
  if(to===NAME) return Math.min(wornAt,clamp((1-clock)/(1-TRAVEL)))
  return wornAt+(1-wornAt)*clamp(clock/(1-TRAVEL))
}

/* ───────── per frame ───────── */
function wanted(s) {
  const {H,calm}=env, broken=calm ? Number(s>find('work').offsetTop-.4*H) : clamp((s-6)/(.6*H))
  let k=STOPS.length-1
  while(k>=CLOUD && s<=(way>0 ? stops[k].down : way<0 ? stops[k].up : (stops[k].down+stops[k].up)/2)) k--
  if(k>=CLOUD) return [k,1]
  // The name and the laptop share one build, unless the cubes still come from elsewhere.
  if(!tied && to<=LAPTOP) return [to===NAME ? Number(broken>.65) : Number(broken>.35),broken]
  return [Number(broken>.5),broken]
}
function lockIn(t,quietly) {
  if(!armed[to]) return
  armed[to]=false
  if(quietly || !stops[to].cells || STOPS[to][1]==='city') return
  impacts++
  hit={k:to,t}
  const {box}=stops[to], {DPR,H}=env
  if(inView(stops[to],seen*DPR,H*DPR)) window.Sound?.impact(clamp(Math.sqrt(box.width*box.height)/700,.4,.8))
}
// Returns true while something on the canvas moves.
function update(frame) {
  if(!ready) return false
  const {H,calm}=env, {scrollY:s,t,mouse}=frame, dt=Math.min(frame.dt,100)
  const jumped=seen===null || abs(s-seen)>Math.max(.75*H,12*frame.dt)
  flow=jumped ? 0 : (s-seen)/Math.max(frame.dt,1)
  seen=s
  // Turning round counts once it is more than a wobble.
  if(jumped) {way=0;turnAt=s}
  else if((s-turnAt)*way>0) turnAt=s
  else if(abs(s-turnAt)>.06*H) {way=Math.sign(s-turnAt);turnAt=s}
  const [k,broken]=wanted(s)
  if(jumped || calm) {
    show(k,broken)
    if(clock===1) lockIn(t,true)
    const again=redraw
    redraw=false
    return jumped || again
  }
  if(tied ? k>LAPTOP : k!==to) build(k)
  const was=clock
  if(tied) {
    // Follow the scroll, but never faster than a normal build.
    speed+=(clamp((broken-clock)*7,-1,1)/BUILD-speed)*(1-Math.exp(-dt/100))
    clock=clamp(clock+speed*dt)
    if(abs(broken-clock)<.004) {clock=broken;speed=0}
  } else clock=Math.min(1,clock+dt/span())
  // As many cubes are in the air as have left and not landed. A slow scroll moves the name's cubes slowly.
  if(clock!==was) window.Sound?.cubes(Math.min(1,clock/(1-TRAVEL),(1-clock)/(1-TRAVEL))*Math.min(1,abs(clock-was)*BUILD/dt),dt)
  // A shape strikes when it locks in, and again only once it has come apart.
  armed=armed.map((on,i)=>on || (i!==to ? tied || clock>.4 : tied && clock<.6))
  if(clock===1 && was<1) {
    lockIn(t)
    if(!tied) {
      HOME.fill(to)
      if(to<=LAPTOP) tie(to)
    }
  }
  let turning=false
  if(STOPS[to][1]==='bust') {
    const goal=mouse.on && quality<2 ? mouse.x*TURN : 0
    turning=abs(goal-turn)>.002
    if(turning) project(stops[to],turn+=(goal-turn)*(1-Math.exp(-dt/170)))
    stops[to].turning=turning
  }
  const again=redraw
  redraw=false
  return clock!==was || !!hit || turning || again
}

function strike(ctx,t,shift) {
  if(!hit) return
  const u=t-hit.t
  if(u<0 || u>360) {hit=null;return}
  const {DPR}=env, {box}=stops[hit.k], rand=seeded(hit.k*31+7)
  const x=(box.x+box.width/2)*DPR, y=(box.y+box.height/2)*DPR-shift
  // one scale both ways, or a wide shape such as the chart squashes the burst
  const size=Math.sqrt(box.width*.72/235*box.height*.58/180)*DPR, rx=235*size, ry=180*size
  ctx.save()
  ctx.translate(x,y)
  ctx.globalAlpha=1-clamp((u-85)/155)
  for(let i=0;i<34;i++) {
    const angle=(i+rand()*.7)/34*2*PI, far=.86+rand()*.2, near=.3+rand()*.35, w=[.01,.05,.02,.028,.006][i%5]
    ctx.fillStyle=i%6===1 ? '#1f3bff' : '#101010'
    ctx.beginPath()
    ctx.moveTo(cos(angle-w)*rx*far,sin(angle-w)*ry*far)
    ctx.lineTo(cos(angle+w)*rx*far,sin(angle+w)*ry*far)
    ctx.lineTo(cos(angle)*rx*near,sin(angle)*ry*near)
    ctx.fill()
  }
  const grow=u<72 ? .76+.24*u/72 : 1+.12*clamp((u-158)/202)
  ctx.scale(size*grow,size*grow)
  ctx.translate(-73,0)   // the artwork leans right of its origin
  ctx.globalAlpha=1-clamp((u-158)/202)
  ctx.fillStyle='#1f3bff'
  ctx.fill(BURST)
  ctx.fillStyle='#fffdf3'
  ctx.fill(FLASH)
  ctx.lineWidth=2
  ctx.strokeStyle='#101010'
  ctx.stroke(FLASH)
  ctx.restore()
}

const stamp=(ctx,{image,left,top,half,tall},x,y)=>ctx.drawImage(image,left,top,half*2,tall*2,x-half,y-tall,half*2,tall*2)
const inView=({box},shift,view)=>box.y*env.DPR-shift<view+60 && (box.y+box.height)*env.DPR-shift>-60
// Every cube of a finished shape, in place. It is drawn once and then reused.
function settled(ctx,stop,shift,view) {
  if(!inView(stop,shift,view)) return
  const {X,Y,A,T,order,twin,bend,box}=stop, {DPR}=env, angle=round(stop.angle*180/PI || 0)
  const all=(pen,dx,dy)=>{for(const i of order) if(!twin[i]) stamp(pen,sprite(T[i],A[i],angle,bend),X[i]-dx,Y[i]-dy)}
  ctx.globalAlpha=1
  if(stop.turning) return all(ctx,0,shift)
  if(!stop.art || stop.artAngle!==stop.angle) {
    const pad=round((box.width*(stop.pad || .06)+8)*DPR), canvas=document.createElement('canvas')
    const x=Math.max(-pad,round(box.x*DPR)-pad), y=round(box.y*DPR)-pad
    canvas.width=Math.min(round(box.width*DPR)+2*pad,env.W*DPR+2*pad); canvas.height=round(box.height*DPR)+2*pad
    all(canvas.getContext('2d'),x,y)
    stop.art={canvas,x,y}
    stop.artAngle=stop.angle
  }
  ctx.drawImage(stop.art.canvas,stop.art.x,stop.art.y-shift)
}

/* Screen position of cube i in a stop. The cloud belongs to the window, not to the page. */
let shiftNow=0, driftNow=0
function cloudY(stop,i,looped) {
  const {DPR,H}=env, y=stop.Y[i]-clamp(seen-stop.down,0,1e5)*DPR*stop.lag[i], loop=(H+80)*DPR
  return looped ? wrap(y,loop) : y
}
const placeX=(stop,i)=>stop.fixed ? stop.X[i]+cos(driftNow/2300+i*1.7)*3*env.DPR : stop.X[i]
const placeY=(stop,i,flying)=>stop.fixed ?
  (flying ? cloudY(stop,i,false)+K[i] : cloudY(stop,i,true))+(sin(driftNow/1900+i)*3-40)*env.DPR : stop.Y[i]-shiftNow

function draw(ctx,frame) {
  if(!ready) return
  const {DPR,W,calm,small}=env, {t,dt}=frame, view=ctx.canvas.height, wide=W*DPR
  const shift=shiftNow=round(frame.scrollY*DPR)
  driftNow=frame.drift
  ctx.save()
  ctx.resetTransform()
  if(calm) {
    for(const stop of stops) if(stop.cells) settled(ctx,stop,shift,view)
    return void ctx.restore()
  }
  strike(ctx,t,shift)
  const last=stops[to], name=stops[NAME], done=clock===1
  if(tied && clock===0) return void ctx.restore()
  if(done && !last.fixed) {
    settled(ctx,last,shift,view)
    return void ctx.restore()
  }
  const put=(x,y,a,tone,alpha,bend,exact)=>{
    if(alpha<.02 || a<.4 || x<-60 || y<-60 || x>wide+60 || y>view+60) return
    ctx.globalAlpha=alpha
    if(exact) return stamp(ctx,sprite(tone,a,0,bend),x,y)
    const art=sprite(tone,Math.max(1,round(a)),0,bend), k=a/art.a
    ctx.drawImage(art.image,art.left,art.top,art.half*2,art.tall*2,x-art.half*k,y-art.tall*k,art.half*2*k,art.tall*2*k)
  }
  // Cubes that have not left yet hold up what remains of the shapes behind.
  if(!done && !tied) stops.forEach((home,k)=>{
    if(k===to || k===NAME || !HOME.includes(k)) return
    for(const i of home.order) {
      if(HOME[i]!==k || clock>B[i] || (home.twin[i] && clock<=B[i%home.count])) continue
      put(placeX(home,i),placeY(home,i),home.A[i],home.T[i],home.O[i],home.bend,!home.fixed)
    }
  })
  const time=span(), wander=STOPS[to][1]==='activity', falls=STOPS[to][1]==='city', swing=(small ? 26 : 70)*DPR
  for(const i of last.order) {
    const p=done ? 1 : progress(i)
    if(p===0) continue
    if(p===1) {
      if(!last.twin[i] && to!==NAME) put(placeX(last,i),placeY(last,i),last.A[i],last.T[i],last.O[i],last.bend,!last.fixed)
      continue
    }
    if(tied) {
      // Above the window the cubes drift over the laptop's column, clear of the project list.
      const above=clamp((shift-name.Y[i])/(.2*view))
      X0[i]=name.X[i]+(last.X[i]-name.X[i])*.75*above; Y0[i]=Math.max(name.Y[i]-shift,-40*DPR); S0[i]=name.A[i]
      VX[i]=VY[i]=M0[i]=0; O0[i]=1; T0[i]=1
    } else if(!SET[i]) {
      const home=stops[HOME[i]]
      X0[i]=placeX(home,i); Y0[i]=placeY(home,i); S0[i]=home.A[i]; O0[i]=home.O[i]; M0[i]=home.bend; T0[i]=home.T[i]
      VX[i]=0; VY[i]=home.fixed ? 0 : -flow*DPR
      SET[i]=1
      settleStart(i)
      PX[i]=X0[i]; PY[i]=Y0[i]
    }
    const e=ease(p)
    let x, y, a, alpha, bend=M0[i]+(last.bend-M0[i])*e, tone=e<.4 ? T0[i] : last.T[i]
    if(GOES[i]) {
      const arc=sin(PI*e), phase=i*2.399, room=(.25+(i*.618%1)*.75), held=carry(p)*(E[i]-B[i])*time
      const tx=placeX(last,i), ty=placeY(last,i,true)
      let dx=cos(phase+e*3)*room*arc, dy=sin(phase+e*3)*room*arc*.8
      if(wander) {
        dx=(cos(phase+p*7)+.6*sin(phase*1.7+p*11))*room*arc*1.5
        dy=(sin(phase*1.3+p*8)+.6*cos(phase+p*12))*room*arc*1.3
      } else if(falls) dy=-arc*(1+room)*1.6
      x=X0[i]+(tx-X0[i])*e+VX[i]*held+dx*swing
      y=Y0[i]+(ty-Y0[i])*e+VY[i]*held+dy*swing
      a=S0[i]+(last.A[i]-S0[i])*e
      // On phones, and over the closing line, cubes pass behind large text, so they fade on the way.
      alpha=(O0[i]+(last.O[i]-O0[i])*e)*(small || falls ? 1-.65*arc : 1)
    } else if(p<.5) {
      if(tied || HOME[i]===NAME || (HOME[i]>=0 && stops[HOME[i]].twin[i])) {PS[i]=0;continue}
      x=X0[i]; y=Y0[i]-shift+G0[i]; a=S0[i]*(1-ease(p*2)); alpha=O0[i]; bend=M0[i]; tone=T0[i]
    } else {
      if(last.twin[i] || to===NAME) {PS[i]=0;continue}
      x=placeX(last,i); y=placeY(last,i,true); a=last.A[i]*ease(p*2-1); alpha=last.O[i]; bend=last.bend; tone=last.T[i]
    }
    if(dt>0) {WX[i]=(x-PX[i])/dt;WY[i]=(y-PY[i])/dt}
    if(abs(WX[i])+abs(WY[i])>20*DPR) WX[i]=WY[i]=0   // first frame of a flight
    PX[i]=x; PY[i]=y; PS[i]=a; PO[i]=alpha; PM[i]=bend; T0[i]=tone
    put(x,y,a,tone,alpha,bend)
  }
  ctx.restore()
}

window.Journey={
  // Returns, for each grain, the wear() value at which it leaves the name.
  measure(next) {
    const at=seen
    if(env?.DPR!==next.DPR) {sprites.clear();sheet=null}
    env=next
    env.city=cityCells()
    N=Math.max(env.small ? 900 : 2000,MOST,env.city.cells.length)
    crew()
    seen=hit=null
    const leave=layout()
    tie(0)
    if(at!==null && ready) {
      // This can run in the middle of a frame, so keep the shape that is on screen.
      show(...wanted(at))
      if(clock===1) lockIn(0,true)
      seen=at
      redraw=true
    }
    return leave
  },
  update,
  draw,
  wear,
  watch,
  stand,
  level:()=>LEVELS[quality],
  // True when a sharper or softer canvas would not be noticed.
  hidden:()=>ready && seen!==null && clock===1 && (!!stops[to].fixed || !inView(stops[to],seen*env.DPR,env.H*env.DPR)),
  state() {
    const at=tied && clock===0 ? NAME : to, {box,fixed}=stops[at] || {}
    return {from:STOPS[tied && clock===0 ? NAME : from][1],to:STOPS[at][1],mix:at===NAME && tied ? 1 : clock,impacts,quality,
      cubes:round(crowd()*LEVELS[quality].share),anchor:box ? {...box,y:box.y-(fixed ? 0 : scrollY)} : null}
  },
}
