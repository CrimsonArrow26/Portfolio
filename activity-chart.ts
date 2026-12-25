// Geometry of the commit chart, shared by the particle shape and its hover labels.
// Laid out like GitHub's calendar: one square per day, one column per week, Sunday on top.
// The year folds into rows of 27 weeks so the squares stay large. Units are one day wide.
import activity from './github-activity.json'

export type Day=[date:string,count:number,level:number]
export const days=activity.days as Day[]
// Where one step right, down a weekday and up lands on screen, for flat squares and 3D towers.
export const FLAT={x:[1,0],y:[0,1],z:0}
export const TOWER={x:[1,0],y:[-.3,.7],z:1}   // z = 1 keeps the front of every cube square
export const height=(count:number)=>count ? 1+Math.round(.5*Math.sqrt(count)) : 1   // of a tower, in cubes
export const TILE=.86   // the square's share of its day; the rest is the gap
export const ROW=27
const FOLD=1.5  // the space between rows for the month names
// Paper, then four blues. FACES are the front and side of a tower in each blue.
export const SHADES=['#fffef6','#d6dbff','#a9b5ff','#7488ff','#3d56ff']
export const FACES=[['#b9c1ee','#9fa8da'],['#8b98ea','#7480cf'],['#5d72ec','#4a5dcc'],['#2f47e6','#2236bd']]
// GitHub scales its shades to the busiest day, which leaves most days in the palest one.
export const shade=(count:number)=>[1,2,5,12].filter(least=>count>=least).length

export function chart(weeks:number,deep=false) {
  const shown=days.slice(Math.max(0,Math.ceil(days.length/7)-weeks)*7), view=deep ? TOWER : FLAT
  const columns=Math.ceil(shown.length/7), rows=Math.ceil(columns/ROW), across=Math.min(columns,ROW)
  const tall=rows*7+(rows-1)*FOLD, week=(i:number)=>Math.floor(i/7)%ROW, row=(i:number)=>Math.floor(i/7/ROW)
  const lean=-view.y[0], near=view.y[1], rise=(i:number)=>height(shown[i][1])*view.z*TILE
  // Room above each row: for its towers, and in front of the row behind for the month names.
  const room=Array.from({length:rows},(_,r)=>!deep ? (r ? FOLD : 0) :
    Math.max(...shown.map((_,i)=>row(i)===r ? rise(i)-i%7*near : 0))+(r ? 1.3 : 0))
  const need=rows*7*near+room.reduce((a,b)=>a+b,0)
  // Towers use the same space as the squares, so nothing on the page moves.
  const width=Math.max(across+7*lean,need*across/tall), full=width*tall/across
  const left=(width-across+7*lean)/2, tops=room.map((_,r)=>full-need+r*7*near+room.slice(0,r+1).reduce((a,b)=>a+b,0))
  // corner: the back left corner of a day; tile: the same for its square, which leaves a gap
  const corner=(i:number):[number,number]=>[left+week(i)-i%7*lean,tops[row(i)]+i%7*near]
  const edge=(1-TILE)/2
  const tile=(i:number)=>{const [x,y]=corner(i);return {x:x+edge*(1-lean),y:y+edge*near,up:deep ? rise(i) : 0}}
  const order=shown.map((_,i)=>i).sort((a,b)=>row(b)-row(a) || b%7-a%7 || b-a)   // front to back
  const over=(px:number,py:number,x:number,y:number,size:number,up:number)=>{
    const l=lean*size, n=near*size, t=(py-y+up)/n, s=l ? (x+size-px)/l : -1
    return px>=x-l && px<=x+size-l && py>=y+n-up && py<=y+n || t>=0 && t<=1 && px>=x-l*t && px<=x+size-l*t ||
      s>=0 && s<=1 && py>=y+n*s-up && py<=y+n*s
  }
  // The day under a point, or null. Front towers hide the ones behind; gaps belong to their day.
  const find=(px:number,py:number)=>order.find(i=>{const {x,y,up}=tile(i);return over(px,py,x,y,TILE,up)}) ??
    order.find(i=>{const [x,y]=corner(i);return over(px,py,x,y,1,0)}) ?? null
  return {shown,corner,tile,find,width,height:full}
}
