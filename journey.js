// The scroll journey: the name breaks into cubes that travel down the page and
// build one shape per section. The canvas loop in splash.template.html drives it.
// Scroll decides every position, so scrolling back plays it in reverse.
import {springValue} from 'framer-motion'
import {SHAPES} from './shapes.js'

const STOPS=[['home','name'],['archive','cloud'],['experience','stairs'],['analytics','chart'],
  ['recognition','trophy'],['leadership','flag'],['about','bust'],['closing','fall']]
// Only cells that can be seen, ordered far to near and bottom to top. The figure turns,
// so it keeps every cell with an open face; the others lose all that sit behind another.
const CELLS=Object.fromEntries(Object.entries({...SHAPES,bust:SHAPES.bust||SHAPES.monogram}).map(([name,cells])=>{
  const taken=new Set(cells.map(([x,y,z])=>x+','+y+','+z)), has=(x,y,z)=>taken.has(x+','+y+','+z)
  const reach=Math.max(...cells.flatMap(([x,y,z])=>[x,y,z]))
  const seen=([x,y,z])=>{
    if(has(x+1,y,z) && has(x,y+1,z) && has(x,y,z+1)) return false
    if(name!=='bust') for(let n=1;n<=reach;n++) if(has(x+n,y+n,z+n)) return false
    return true
  }
  return [name,cells.filter(seen).sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2])]
}))
const MOST=Math.max(...Object.values(CELLS).map(cells=>cells.length))
const FACES=[['#fffef6','#f7f5eb','#c4c1b7'],['#2a2a28','#111','#000'],['#1f3bff','#1025ad','#07135c']] // top, front, side
const EDGE=['#101010','#4a4a45','#050d40']
const TRAVEL=.5              // share of a change that one cube spends moving
const TURN=12*Math.PI/180    // furthest the figure turns with the mouse
const BURST=new Path2D('M0-165 22-83 112-176 64-80 238-131 103-45 292-31 83 2 265 96 93 53 153 157 39 85 12 187-13 91-88 149-43 37-132 8-47-17-104-111-19-63Z')
const FLASH=new Path2D('M-12-95 27-75 83-126 64-54 187-97 80-22 212-22 63 8 167 68 73 49 112 135 33 78 4 140-14 63-65 90-29 16-93-5-29-18-70-80-10-44Z')

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ease=t=>t<.5 ? 4*t*t*t : 1-(2-2*t)**3/2
const wrap=(v,n)=>((v%n)+n)%n
const {sin,cos,PI,round}=Math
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
let from=0, to=0, mix=1, turn=0, seen=null, aim=0, impacts=0, hit=null
let armed=STOPS.map(()=>true)
const pos=springValue(0,{stiffness:300,damping:35})

/* ───────── cube sprites ───────── */
// a = half the cube's width in device pixels. Whole numbers keep settled cubes seamless.
const sprites=new Map()
const rise=a=>[Math.max(1,round(a*.577)),Math.max(1,round(a*1.155))]
function sprite(tone,a,angle=0) {
  const key=tone+a*4+(angle+30)*4096
  let art=sprites.get(key)
  if(art) return art
  const [b,h]=rise(a), r=angle*PI/180, c=cos(r), s=sin(r)
  const x=[(c-s)*a,(c+s)*b], y=[-(c+s)*a,(c-s)*b]
  const canvas=document.createElement('canvas'), half=Math.ceil(a*1.25)+2, tall=Math.ceil(b+h/2)+3
  canvas.width=half*2; canvas.height=tall*2
  const pen=canvas.getContext('2d')
  pen.translate(half-(x[0]+y[0])/2,tall-(x[1]+y[1]-h)/2)
  const lined=a>=4*env.DPR
  pen.lineJoin='round'
  pen.lineWidth=lined ? Math.max(1,a*.09) : .6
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
  const up=[0,-h]
  face(FACES[tone][2],x,y,up)
  face(FACES[tone][1],y,x,up)
  face(FACES[tone][0],up,x,y)
  art={canvas,half,tall,a}
  sprites.set(key,art)
  return art
}

/* ───────── where every cube belongs in every shape ───────── */
const table=()=>({X:new Float32Array(N),Y:new Float32Array(N),A:new Float32Array(N),T:new Uint8Array(N),
  O:new Float32Array(N).fill(1),wait:new Float32Array(N),twin:new Uint8Array(N),order:Uint16Array.from({length:N},(_,i)=>i)})
// Shapes with fewer cells than cubes share them. Only the first cube of a cell is drawn at rest.
function share(stop,count) {
  let n=0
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
  const wait=stops[1].wait
  for(let i=0;i<N;i++) {
    const block=list.length && list[i%list.length].map(k=>name.grains[k])
    const mid=axis=>block.reduce((sum,g)=>sum+g[axis],0)/block.length+size/4
    stop.X[i]=(block ? mid(0) : name.left+rand()*name.width)*DPR
    stop.Y[i]=(block ? mid(1) : name.top+rand()*name.height)*DPR
    stop.A[i]=Math.max(1,size/2*DPR)
    stop.T[i]=1
  }
  // A grain goes when its cube sets off.
  list.forEach((block,b)=>block.forEach(k=>{leave[k]=wait[b%N]*(1-TRAVEL)}))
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
  const {DPR}=env, rand=seeded(name.length*97), {box}=stop
  const cells=CELLS[name]
  let l=1/0,r=-1/0,t=1/0,b=-1/0,low=1/0,high=-1/0,mx=0,my=0
  const span=[1/0,-1/0,1/0,-1/0]
  for(const [x,y,z] of cells) {
    l=Math.min(l,x-y-1); r=Math.max(r,x-y+1)
    t=Math.min(t,(x+y)*.577-(z+1)*1.155); b=Math.max(b,(x+y+2)*.577-z*1.155)
    low=Math.min(low,z); high=Math.max(high,z)
    span[0]=Math.min(span[0],x); span[1]=Math.max(span[1],x)
    span[2]=Math.min(span[2],y); span[3]=Math.max(span[3],y)
  }
  mx=(span[0]+span[1])/2; my=(span[2]+span[3])/2
  const room=name==='bust' ? .94 : 1 // space to turn in
  const a=clamp(Math.floor(Math.min(box.width*room/(r-l),box.height*room/(b-t))*DPR),2,16*DPR)
  const [d,h]=rise(a)
  const left=round((box.x+box.width/2)*DPR-(l+r)/2*a)
  const top=round((box.y+box.height/2)*DPR-(t+b)/2*a)
  Object.assign(stop,{cells,a,d,h,left,top,mx,my,angle:0})
  stop.box={x:(left+l*a)/DPR,y:(top+t*a)/DPR,width:(r-l)*a/DPR,height:(b-t)*a/DPR}
  share(stop,cells.length)
  for(let i=0;i<N;i++) {
    const [,,z,tone]=cells[i%cells.length]
    stop.A[i]=a
    stop.T[i]=tone
    stop.wait[i]=.62*(z-low)/(high-low||1)+.38*rand()   // built from the ground up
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

function fallStop(stop) {
  const {W,DPR,small}=env, rand=seeded(41), {box}=stop
  const a=round((small ? 3 : 4)*DPR), [d,h]=rise(a), cells=[]
  const floor=round((box.y+box.height)*DPR)
  const columns=Math.ceil(W*DPR/(2*a))+1
  for(let row=0;row<2;row++) for(let k=0;k<columns;k++) {
    const x=k/columns*30+row*1.7
    const heap=clamp(.42+.3*sin(x)+.22*sin(x*2.3+1)+.18*sin(x*5.1))+rand()*.35-.12
    const tall=round(heap*(small ? 3.4 : 4.6))
    for(let n=0;n<tall;n++) cells.push([k*2*a+row*a,floor-d-h/2-n*h-(1-row)*d])
  }
  share(stop,cells.length)
  for(let i=0;i<N;i++) {
    const cell=cells[i%cells.length]
    stop.X[i]=cell[0]; stop.Y[i]=cell[1]
    stop.A[i]=a
    stop.T[i]=tint(rand())
    stop.wait[i]=rand()
  }
}

/* ───────── sections ───────── */
// Offsets ignore the headings' arrival animation.
function roomIn(section) {
  const {W,small}=env, edge=W*.075, top=section.offsetTop, bottom=top+section.offsetHeight
  const h2=section.querySelector('h2'), under=h2 ? h2.offsetTop+h2.offsetHeight+16 : top
  if(section.id==='closing') return {x:0,y:bottom-48,width:W,height:48}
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
  ready=sections[2].offsetHeight>0
  stops=STOPS.map(()=>table())
  cloudStop(stops[1])
  const leave=nameStop(stops[0])
  if(!ready) return leave
  // start and end: the scroll range in which each shape holds still.
  STOPS.forEach(([,name],k)=>{
    const stop=stops[k], section=sections[k], top=section.offsetTop
    const centred=top+section.offsetHeight/2-H/2
    stop.start=Math.min(top,centred)-.16*H
    stop.end=Math.max(top,centred)+.06*H
    if(name==='name') {stop.start=-1/0;stop.end=6}
    if(name==='cloud') {stop.start=.9*H;stop.end=sections[k+1].offsetTop-.8*H}
    if(name==='fall') {stop.start=centred-.08*H;stop.end=1/0}
    if(k<2) return
    stop.box=roomIn(section)
    if(name==='fall') fallStop(stop)
    else shapeStop(stop,name)
  })
  for(let k=stops.length-1;k>0;k--) stops[k-1].end=Math.min(stops[k-1].end,stops[k].start-.2*H)
  return leave
}

let height=0
new ResizeObserver(()=>{
  const site=find('site').offsetHeight
  if(site===height) return
  height=site
  layout()
}).observe(find('site'))

/* ───────── per frame ───────── */
function update(frame) {
  if(!ready) return
  const {H,calm}=env, {scrollY,t}=frame
  const jumped=seen===null || Math.abs(scrollY-seen)>.75*H
  seen=scrollY
  if(jumped || calm) pos.jump(scrollY)
  else if(aim!==scrollY) pos.set(scrollY)
  aim=scrollY
  const s=pos.get()
  let k=stops.findIndex(stop=>s<=stop.end)
  if(k<0) k=stops.length-1
  if(s>=stops[k].start || k===0) {from=Math.max(0,k-1);to=k;mix=1}
  else {
    from=k-1; to=k
    mix=(s-stops[from].end)/(stops[k].start-stops[from].end)
    // Without motion a section simply owns its finished shape.
    if(calm) {to=mix<(from ? .5 : .8) ? from : to;from=Math.max(0,to-1);mix=1}
  }
  // A shape strikes when it locks in, and again only once it has come apart.
  armed=armed.map((on,i)=>on || (i===to ? mix : i===from ? 1-mix : 0)<.6)
  if(mix===1 && armed[to]) {
    if(jumped) armed[to]=false
    else if(Math.abs(pos.getVelocity())<2.2*H) {
      armed[to]=false
      if(!calm && stops[to].cells) {impacts++;hit={k:to,t}}
    }
  }
}

function strike(ctx,t,shift) {
  if(!hit) return
  const u=t-hit.t
  if(u<0 || u>360) {hit=null;return}
  const {DPR}=env, {box}=stops[hit.k], rand=seeded(hit.k*31+7)
  const x=(box.x+box.width/2)*DPR, y=(box.y+box.height/2)*DPR-shift
  const rx=box.width*DPR*.72, ry=box.height*DPR*.58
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
  ctx.scale(rx/235*grow,ry/180*grow)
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

const stamp=(ctx,art,x,y)=>ctx.drawImage(art.canvas,x-art.half,y-art.tall)
// Every cube of a finished shape, in place.
function settled(ctx,stop,shift,view) {
  if(stop.box.y*env.DPR-shift>view+60 || (stop.box.y+stop.box.height)*env.DPR-shift<-60) return
  const angle=round(stop.angle*180/PI || 0), {X,Y,A,T,twin,order}=stop
  ctx.globalAlpha=1
  for(const i of order) if(!twin[i]) stamp(ctx,sprite(T[i],A[i],angle),X[i],Y[i]-shift)
}

function draw(ctx,frame) {
  if(!ready) return
  const {DPR,W,calm,small}=env, {t,mouse}=frame
  const shift=round(frame.scrollY*DPR), view=ctx.canvas.height, wide=W*DPR
  ctx.save()
  ctx.resetTransform()
  if(calm) {
    for(const stop of stops.slice(2)) settled(ctx,stop,shift,view)
    ctx.restore()
    return
  }
  const last=stops[to], first=stops[from]
  if(last===stops[6] || first===stops[6]) {
    turn+=((mouse.on ? mouse.x*TURN : 0)-turn)*.09
    if(Math.abs(turn-stops[6].angle)>.0005) project(stops[6],turn)
  }
  strike(ctx,t,shift)
  if(mix===1 && to>1) {
    settled(ctx,last,shift,view)
    ctx.restore()
    return
  }
  if(mix===1 && to===0) return void ctx.restore()

  const s=pos.get(), cloud=stops[1], slide=(clamp(s,cloud.start,cloud.end)-cloud.start)*DPR
  const loop=(env.H+80)*DPR
  // Screen position of cube i in a stop. The cloud belongs to the window, not to the page.
  const placeY=(stop,i)=>stop.fixed ? wrap(stop.Y[i]-slide*stop.lag[i],loop)-40*DPR+sin(t/1900+i)*3*DPR : stop.Y[i]-shift
  const placeX=(stop,i)=>stop.fixed ? stop.X[i]+cos(t/2300+i*1.7)*3*DPR : stop.X[i]
  const swing=(small ? 26 : 70)*DPR, falling=to===7
  const {order}=mix<.5 && from>1 ? first : last
  for(const i of order) {
    const p=mix===1 ? 1 : clamp((mix-last.wait[i]*(1-TRAVEL))/TRAVEL)
    if(p===0 && (from===0 || first.twin[i])) continue
    if(p===1 && last.twin[i]) continue
    const e=ease(p), arc=sin(PI*e)
    // On phones the cubes have to pass behind headings, so they fade on the way.
    const alpha=(first.O[i]+(last.O[i]-first.O[i])*e)*(small ? 1-.65*arc : 1)
    if(alpha<.02) continue
    let x=placeX(last,i), y=placeY(last,i), a=last.A[i]
    if(p<1) {
      const x0=placeX(first,i), y0=placeY(first,i), phase=i*2.399
      const reach=swing*arc*(.25+(i*.618%1)*.75)
      x=x0+(x-x0)*e+cos(phase+e*3)*reach
      y=y0+(y-y0)*(falling ? p*p : e)+sin(phase+e*3)*reach*(falling ? .3 : .8)
      a=first.A[i]+(a-first.A[i])*e+(from===0 ? arc*(small ? 2 : 3.5)*DPR : 0)
    }
    if(x<-60 || x>wide+60 || y<-60 || y>view+60) continue
    ctx.globalAlpha=alpha
    const tone=e<.4 ? first.T[i] : last.T[i]
    const art=sprite(tone,Math.max(1,round(a)))
    if((p===1 && !last.fixed) || p===0) stamp(ctx,art,x,y)
    else {
      const k=a/art.a
      ctx.drawImage(art.canvas,x-art.half*k,y-art.tall*k,art.canvas.width*k,art.canvas.height*k)
    }
  }
  ctx.restore()
}

window.Journey={
  // Returns, for each grain, the wear() value at which it leaves the name.
  measure(next) {
    if(env?.DPR!==next.DPR) sprites.clear()
    env=next
    N=Math.max(env.small ? 900 : 2000,MOST)
    seen=hit=null
    from=to=0; mix=1
    return layout()
  },
  update,
  draw,
  // How far the name has come apart, 0 to 1.
  wear:()=>!env || env.calm || to===0 ? 0 : from===0 && to===1 ? mix : 1,
  state() {
    const {box}=stops[to] || {}, fixed=stops[to]?.fixed
    return {from:STOPS[from][1],to:STOPS[to][1],mix,cubes:N,impacts,
      anchor:box ? {...box,y:box.y-(fixed ? 0 : scrollY)} : null}
  },
}
