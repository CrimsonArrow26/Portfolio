// Voxel maps for the particle journey. Each cube is [x,y,z,tone]:
// +x right-down, +y left-down, +z up; tone 0 paper, 1 ink, 2 cobalt.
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

// Proof: five bars on an ink plate, tallest at the back.
const chart=finish(m=>{
  box(m,0,0,0,7,30,1,INK)
  ;[4,8,12,17,23].forEach((h,i)=>{
    const y=24-i*6, best=i===4
    box(m,1,y,1,5,4,h,best ? BLUE : PAPER)
    if(!best) box(m,1,y,h,5,4,1,INK)
  })
})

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

export const SHAPES={stairs,chart,trophy,flag,monogram}
