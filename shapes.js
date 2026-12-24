// Voxel maps for the particle journey. Each cube is [x,y,z,tone]:
// +x right-down, +y left-down, +z up; tone 0 paper, 1 ink, 2 cobalt.
import {chart,shade,height} from './activity-chart'

const PAPER=0, INK=1, BLUE=2

// A shape is built into a Map, so later parts repaint earlier ones.
const put=(m,x,y,z,t)=>m.set(x+','+y+','+z,[x,y,z,t])
function box(m,x,y,z,w,d,h,t) {
  for(let i=0;i<w;i++) for(let j=0;j<d;j++) for(let k=0;k<h;k++) put(m,x+i,y+j,z+k,t)
}
// Round slab about the origin; r may end in .5 for a smoother rim.
function disc(m,z,r,t,inner=-1) {
  const n=Math.ceil(r)
  for(let x=-n;x<=n;x++) for(let y=-n;y<=n;y++) {
    const q=Math.hypot(x,y)
    if(q<=r && q>inner) put(m,x,y,z,t)
  }
}
// Upright bitmap read along +x, extruded along +y. The front layer takes tone t.
function bitmap(m,rows,x,y,z,d,t,side=t) {
  rows.forEach((row,r)=>[...row].forEach((c,col)=>{
    if(c==='#') for(let j=0;j<d;j++) put(m,x+col,y+j,z+rows.length-1-r,j===d-1 ? t : side)
  }))
}

// Drop buried cubes (all six sides covered) and move the box to 0.
function finish(build) {
  const m=new Map()
  build(m)
  const all=[...m.values()]
  const open=all.filter(([x,y,z])=>[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
    .some(([a,b,c])=>!m.has((x+a)+','+(y+b)+','+(z+c))))
  const low=[0,1,2].map(i=>Math.min(...open.map(v=>v[i])))
  return open.map(([x,y,z,t])=>[x-low[0],y-low[1],z-low[2],t])
}

// Experience: six steps climbing toward -y, a flag on the top one.
const stairs=finish(m=>{
  const W=12, D=4, RISE=3
  for(let i=0;i<6;i++) {
    const y=(5-i)*D, h=(i+1)*RISE, top=i===5
    box(m,0,y,0,W,D,h,top ? BLUE : PAPER)
    if(!top) box(m,0,y+D-1,h-1,W,1,1,INK) // nosing
  }
  box(m,5,1,18,1,1,10,INK)
  bitmap(m,['####..','######','######','####..'],6,1,23,1,BLUE)
})

// Selected work: an open laptop. The screen stands at the back and faces +y.
const laptop=finish(m=>{
  const W=26, D=17
  box(m,0,0,0,W,D,1,INK)
  box(m,0,0,1,W,D,1,PAPER)
  // keyboard: a dark well, rows of paper keys two cubes wide, and a space bar
  box(m,1,2,1,24,8,1,INK)
  for(let y=3;y<=7;y+=2) for(let x=2;x<23;x+=3) box(m,x,y,1,2,1,1,PAPER)
  box(m,8,8,1,10,1,1,PAPER)
  // trackpad
  box(m,8,11,1,10,5,1,INK)
  box(m,9,12,1,8,3,1,PAPER)
  // lid, display and hinge
  box(m,0,0,2,W,1,18,PAPER)
  box(m,1,0,3,24,1,16,INK)
  box(m,4,0,2,18,1,1,INK)
  const line=(x,row,w,t)=>box(m,x,0,row,w,1,1,t)
  // </> between two lines of code
  line(3,17,5,BLUE); line(9,17,8,PAPER)
  line(3,4,9,PAPER); line(13,4,6,BLUE)
  bitmap(m,[
    '....#.......##..#....',
    '...##.......##..##...',
    '..##.......##....##..',
    '.##........##.....##.',
    '##........##.......##',
    '.##.......##......##.',
    '..##.....##......##..',
    '...##....##.....##...',
    '....#...##......#....',
  ],2,0,6,1,BLUE)
  for(const c of m.values()) if(c[1]===0 && c[2]>=6 && c[2]<=14 && c[3]===BLUE && c[0]>=10 && c[0]<=16) c[3]=PAPER
})

// Analytics: one square or tower per day of the GitHub year, x = week, y = weekday. It has its
// own viewing angles, in activity-chart.ts. Tones 3 to 6 are its own blues.
const year=(weeks,deep)=>chart(weeks).shown.flatMap(([,count],i)=>Array.from({length:deep ? height(count) : 1},(_,z)=>
  [Math.floor(i/7),i%7,z,[0,3,4,5,6][shade(count)]]))
const activity=year(54)
const activityPhone=year(26)
const activityTowers=year(54,true)
const activityTowersPhone=year(26,true)

// Recognition: handles lie on the x-y diagonal, which is flat to the screen.
const trophy=finish(m=>{
  for(let z=0;z<3;z++) disc(m,z,6,INK)
  disc(m,3,4,PAPER)
  for(let z=4;z<11;z++) disc(m,z,1.5,PAPER)
  disc(m,7,2.5,BLUE) // knot
  const bowl=[3,4.5,6,7,7.6,8,8.3,8.5,8.7,8.8,8.9,9]
  bowl.forEach((r,i)=>disc(m,11+i,r,PAPER,i>8 ? r-1.7 : -1))
  disc(m,19,7.3,INK) // the shade inside the cup
  disc(m,23,9.4,BLUE,7)
  // handles: u runs across the screen, v toward the viewer
  const ear=['#####.','######','....##','....##','....##','....##','...###','..###.','####..','###...']
  for(let x=-14;x<=14;x++) for(let y=-14;y<=14;y++) {
    const u=x-y, v=x+y, a=Math.abs(u)-12
    if(Math.abs(v)>1 || a<0 || a>5) continue
    ear.forEach((row,r)=>{ if(row[a]==='#') put(m,x,y,21-r,BLUE) })
  }
  // band round the bowl (a star breaks up on the stepped curve)
  for(const c of m.values()) if(c[2]>=17 && c[2]<=18 && Math.hypot(c[0],c[1])>6) c[3]=BLUE
})

// Leadership: a waving flag with a paper diamond.
const flag=finish(m=>{
  box(m,0,0,0,12,12,2,INK)
  box(m,2,2,2,8,8,2,PAPER)
  box(m,5,5,4,2,2,24,INK)
  box(m,5,5,28,2,2,2,BLUE)
  const mark=['...#...','..###..','.#####.','#######','.#####.','..###..','...#...']
  for(let i=0;i<20;i++) {
    const wave=Math.round(2*Math.sin(i/19*Math.PI*2)), sag=Math.round(i/8)
    for(let k=0;k<12;k++) {
      const paper=mark[k-3]?.[i-6]==='#'
      box(m,7+i,5+wave,26-sag-k,1,2,1,paper ? PAPER : BLUE)
    }
  }
})

// About: PY in blocks on an ink plinth, cobalt faces with ink sides.
const monogram=finish(m=>{
  const P=['#########..','##########.','###########','###.....###','###.....###','###.....###',
    '###########','##########.','#########..','###........','###........','###........','###........','###........','###........']
  const Y=['###.....###','###.....###','###.....###','.###...###.','.###...###.','..###.###..','..###.###..','...#####...',
    '....###....','....###....','....###....','....###....','....###....','....###....','....###....']
  box(m,0,0,0,30,6,2,INK)
  box(m,1,1,2,28,4,1,PAPER)
  bitmap(m,P,2,2,3,2,BLUE,INK)
  bitmap(m,Y,17,2,3,2,BLUE,INK)
})

// The city along the top of the footer. Lots sit on a square street grid, and the
// strip runs across the screen (x up, y down): a low front row, a tall back row.
const LOT=6, PITCH=8, BLOCKS=8
export const CITY_STEP=[BLOCKS*PITCH,-BLOCKS*PITCH]
// Rows of windows on the two faces in view; some are lit.
function windows(m,x,y,z,w,d,h,lit=3) {
  for(let k=1;k<h-1;k+=2) {
    for(let i=1;i<w-1;i++) put(m,x+i,y+d-1,z+k,(i*3+k)%7<lit ? BLUE : INK)
    for(let j=1;j<d-1;j++) put(m,x+w-1,y+j,z+k,(j*5+k)%7<lit-1 ? BLUE : INK)
  }
}
function tower(m,x,y,w,d,h,roof,t=PAPER) {
  box(m,x,y,1,w,d,h,t)
  windows(m,x,y,1,w,d,h)
  box(m,x,y,h+1,w,d,1,roof)
}
function house(m,x,y) {
  box(m,x,y,1,4,3,3,PAPER)
  put(m,x+1,y+2,1,INK); put(m,x+1,y+2,2,INK)
  put(m,x+3,y+1,2,BLUE)
  box(m,x,y,4,4,3,1,BLUE)
  box(m,x,y+1,5,4,1,1,BLUE)
}
function tree(m,x,y,z=1) {
  put(m,x,y,z,INK)
  box(m,x-1,y,z+1,3,1,1,BLUE); box(m,x,y-1,z+1,1,3,1,BLUE)
  put(m,x,y,z+2,BLUE)
}
// Each draws inside a 6 by 6 lot whose pavement is at z=0.
const BACK=[
  m=>{ // office tower with an antenna
    tower(m,1,1,4,4,8,BLUE)
    box(m,2,2,10,1,1,2,INK); put(m,2,2,12,BLUE)
  },
  m=>{ // stepped roof
    tower(m,1,1,4,4,4,INK)
    box(m,2,2,6,3,3,2,PAPER); put(m,3,4,7,BLUE); put(m,4,3,7,INK)
    box(m,2,2,8,3,3,1,BLUE); put(m,3,3,9,BLUE); put(m,3,3,10,INK)
  },
  m=>{ // water tower
    for(const [x,y] of [[1,1],[4,1],[1,4],[4,4]]) box(m,x,y,1,1,1,4,INK)
    box(m,1,1,5,4,4,3,PAPER)
    box(m,1,1,6,4,4,1,BLUE)
    box(m,1,1,8,4,4,1,INK); box(m,2,2,9,2,2,1,INK)
  },
  m=>{ // glass tower
    box(m,1,1,1,4,4,9,BLUE)
    for(let z=3;z<9;z+=3) box(m,1,1,z,4,4,1,PAPER)
    box(m,1,1,10,4,4,1,INK)
  },
  m=>{ // crane over a half-built block
    box(m,0,3,1,3,3,3,PAPER); windows(m,0,3,1,3,3,3)
    for(const [x,y] of [[0,3],[2,3],[0,5],[2,5]]) box(m,x,y,4,1,1,1,INK)
    box(m,4,1,1,1,1,10,BLUE)
    box(m,0,1,11,6,1,1,BLUE); box(m,5,1,10,1,1,1,INK)
    box(m,1,1,8,1,1,3,INK); put(m,1,1,7,PAPER)
  },
  m=>{ // slab block
    tower(m,0,1,6,4,5,PAPER)
    box(m,1,2,7,2,2,1,INK); box(m,4,2,7,1,1,2,BLUE)
  },
  m=>{ // twin roofs
    tower(m,1,1,4,4,7,INK)
    box(m,2,2,9,2,2,1,PAPER); box(m,2,2,10,2,2,1,BLUE)
  },
  m=>{ // block with a roof garden
    tower(m,1,1,4,4,4,PAPER)
    tree(m,3,3,5)
  },
]
const FRONT=[
  m=>house(m,1,1),
  m=>{ // server rack building: ink cabinet, paper slats, cobalt lights
    box(m,1,1,1,4,4,6,INK)
    for(let z=2;z<6;z+=2) { box(m,2,4,z,2,1,1,PAPER); put(m,4,4,z,BLUE); box(m,4,2,z,1,2,1,PAPER) }
    box(m,1,1,7,4,4,1,PAPER); box(m,2,2,8,2,2,1,BLUE)
  },
  m=>{ tree(m,1,1); tree(m,4,2); tree(m,2,4) },
  m=>{ // shop with a cobalt awning
    box(m,0,1,1,6,3,4,PAPER)
    for(const x of [1,2,4]) box(m,x,3,1,1,1,2,INK)
    box(m,0,4,3,6,1,1,BLUE)
    box(m,0,1,5,6,3,1,INK)
  },
  m=>{ // factory with a chimney
    box(m,0,1,1,4,4,3,PAPER); windows(m,0,1,1,4,4,3)
    for(const x of [0,2]) box(m,x,1,4,1,4,1,BLUE)
    box(m,4,2,1,2,2,6,PAPER); box(m,4,2,5,2,2,1,BLUE); box(m,4,2,7,2,2,1,INK)
  },
  m=>{ // small office with a dish
    tower(m,1,1,4,4,5,BLUE)
    put(m,2,2,7,INK); box(m,1,3,8,3,1,1,PAPER); put(m,2,3,9,PAPER)
  },
  m=>{ house(m,0,0); tree(m,4,4) },
  m=>{ tower(m,2,1,3,4,3,INK); put(m,3,2,5,BLUE) }, // corner kiosk
]
const city=finish(m=>{
  const rows=[[BACK,-PITCH],[FRONT,0]]
  for(const [plans,back] of rows) plans.forEach((plan,i)=>{
    const lot=new Map()
    box(lot,0,0,0,LOT,LOT,1,INK)
    plan(lot)
    // the pavement under a building is never seen
    for(const [key,[x,y,z]] of lot) if(!z && x<LOT-1 && y<LOT-1 && x && y && lot.has(x+','+y+',1')
      && lot.has((x+1)+','+y+',1') && lot.has(x+','+(y+1)+',1')) lot.delete(key)
    for(const [x,y,z,t] of lot.values()) put(m,x+i*PITCH+back,y-i*PITCH,z,t)
  })
})

export const SHAPES={laptop,stairs,activity,activityPhone,activityTowers,activityTowersPhone,trophy,flag,monogram,city}
