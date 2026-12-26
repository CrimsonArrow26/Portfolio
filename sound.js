// Sound effects: real recordings, all in the public domain (public/sfx/SOURCES.txt), in one small file.
// Slams and thuds for impact frames, pouring Lego bricks while cubes fly, and a metal drawer for
// the archive. The button at the bottom right turns them on and off. Nothing is downloaded or
// created while sound is off.
const START_ON=false     // for visitors who have not used the button yet
const KEY='py-sound'
const FILE='/sfx/sfx.mp3'
const LOUD=.7            // volume of everything
const CEILING=.5         // nothing gets louder than this, times LOUD
const PIECES=26          // bricks a second that click into place while a shape settles
const GAP=.07, VOICES=4  // impacts: seconds between two, and how many may ring at once
const PULL=.16           // drawers: seconds between two that open, or two that close
// Where each recording starts in the file, counted from its first loud moment, and its length.
export const CUTS={
  slam:[[-.006,.488],[.542,.545]],
  thud:[[1.147,.328],[1.535,.33],[1.925,.33]],
  tap:[[2.315,.2],[2.575,.2],[2.835,.2]],
  open:[[3.095,.705],[3.86,.745]],
  shut:[[4.665,.7],[5.425,.7]],
  pour:[[6.185,1.3]],
  piece:[[7.545,.067],[7.672,.067],[7.799,.056],[7.915,.068],[8.043,.067],[8.17,.06]],
}

const between=(a,b)=>a+Math.random()*(b-a)

// Plays the recordings. verify-sound.cjs also runs this without speakers, to measure it.
export function studio(ctx,file) {
  const sound=file.getChannelData(0), rate=file.sampleRate
  // Browsers add a little silence in front of a compressed file, and not all the same.
  const zero=sound.findIndex(v=>Math.abs(v)>.05)/rate

  // Everything meets in a compressor, and a curve that bends flat at the ceiling.
  const bus=ctx.createDynamicsCompressor(), limit=ctx.createWaveShaper(), out=ctx.createGain()
  bus.threshold.value=-16; bus.knee.value=6; bus.ratio.value=12; bus.attack.value=.003; bus.release.value=.15
  limit.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1, size=Math.abs(x), bend=CEILING*.6
    return Math.sign(x)*(size<bend ? size : bend+(CEILING-bend)*Math.tanh((size-bend)/(CEILING-bend)))
  })
  out.gain.value=LOUD
  bus.connect(limit).connect(out).connect(ctx.destination)

  const last={}
  function play(kind,at,volume,speed) {
    // Never the same recording twice in a row.
    const all=CUTS[kind], n=((last[kind] ?? -1)+1+Math.floor(Math.random()*(all.length-1)))%all.length
    last[kind]=n
    const source=ctx.createBufferSource(), gain=ctx.createGain()
    source.buffer=file
    source.playbackRate.value=speed
    gain.gain.value=volume
    source.connect(gain).connect(bus)
    source.start(at,Math.max(0,zero+all[n][0]-.004),all[n][1]+.02)
    return at+all[n][1]/speed
  }

  // The pour goes round without a seam: its end fades into its start.
  const [[from,length]]=CUTS.pour, blend=Math.floor(.2*rate), first=Math.floor((zero+from+.02)*rate)
  const round=Math.floor((length-.04)*rate)-blend, pour=ctx.createBuffer(1,round,rate), grain=pour.getChannelData(0)
  for(let i=0;i<round;i++) {
    const mix=Math.min(1,i/blend)
    grain[i]=sound[first+i]*Math.sqrt(mix)+(mix<1 ? sound[first+round+i]*Math.sqrt(1-mix) : 0)
  }
  let flow=null, due=0, before=0
  function stream(level,at) {
    if(!flow) {
      const source=ctx.createBufferSource(), gain=ctx.createGain()
      source.buffer=pour
      source.loop=true
      source.playbackRate.value=between(.8,.95)
      gain.gain.value=0
      source.connect(gain).connect(bus)
      source.start(at,between(0,round/rate))
      source.onended=()=>{if(flow?.source===source) flow=null}
      flow={source,gain:gain.gain}
    }
    // Every call puts off the end a little. Without the next one, the pour runs dry by itself.
    flow.gain.cancelScheduledValues(at)
    flow.gain.setTargetAtTime(level,at,.04)
    flow.gain.setTargetAtTime(0,at+.12,.05)
    flow.source.stop(at+.6)
  }

  let ringing=[]
  const drawers={open:[],shut:[]}
  return {
    out,
    // size: 0 to 1, from a click to the splash landing
    impact(size,at=ctx.currentTime) {
      ringing=ringing.filter(hit=>hit.end>at)
      if(ringing.length>=VOICES || ringing.some(hit=>Math.abs(at-hit.at)<GAP)) return
      const kind=size<.35 ? 'tap' : size<.9 ? 'thud' : 'slam'
      ringing.push({at,end:play(kind,at,.06+.38*size,between(.92,1.06)*(1.05-.15*size))})
      if(kind==='slam') play('thud',at,.25,between(.8,.9))
    },
    // amount: 0 to 1, how many cubes are in the air; dt: milliseconds since the last call
    cubes(amount,dt,at=ctx.currentTime) {
      stream(.34*amount**1.4,at)
      if(amount<before) due+=(.3+.7*amount)*PIECES*Math.min(dt,100)/1000
      before=amount
      for(;due>=1;due--) play('piece',at+between(0,.05),between(.04,.15),between(.7,1.05))
    },
    drawer(opens,at=ctx.currentTime) {
      const kind=opens ? 'open' : 'shut', moving=drawers[kind]=drawers[kind].filter(one=>one.end>at)
      if(moving.length>1 || moving.some(one=>at-one.at<PULL)) return
      moving.push({at,end:play(kind,at,opens ? .24 : .28,between(.96,1.08))})
    },
  }
}

const Audio=window.AudioContext || window.webkitAudioContext
const button=document.getElementById('sound')
let on=START_ON, ctx, kit, rest, loading
try { on=(localStorage.getItem(KEY) ?? (START_ON ? 'on' : 'off'))==='on' } catch {}

async function start() {
  clearTimeout(rest)
  if(!ctx) {
    ctx=new Audio()
    ctx.addEventListener('statechange',show)
  }
  if(ctx.state!=='running') await ctx.resume()
  // Fetched once. Without the file the page stays silent, and the next press tries again.
  loading ||= fetch(FILE).then(got=>got.ok ? got.arrayBuffer() : Promise.reject(got.status))
    .then(data=>ctx.decodeAudioData(data)).then(file=>{kit=studio(ctx,file)}).catch(()=>{loading=null})
  await loading
  if(on && kit) kit.out.gain.setTargetAtTime(LOUD,ctx.currentTime,.005)
}
// Fades out within a few hundredths of a second. The context rests once every tail has ended.
function stop() {
  if(!ctx) return
  kit?.out.gain.setTargetAtTime(0,ctx.currentTime,.01)
  clearTimeout(rest)
  rest=setTimeout(()=>ctx.suspend(),500)
}
// The browser may hold a remembered On back until a click. The button says on only once sound can play.
const audible=()=>on && ctx?.state==='running'
function show() {
  button.setAttribute('aria-pressed',String(audible()))
  button.title=audible() ? 'Turn off sound effects' : 'Turn on sound effects'
}

if(button && !Audio) button.hidden=true
if(button && Audio) {
  show()
  button.addEventListener('click',()=>{
    on=!audible()
    try { localStorage.setItem(KEY,on ? 'on' : 'off') } catch {}
    show()
    if(on) start().then(()=>window.Sound.impact(.45)).catch(()=>{})
    else stop()
  })
  // A remembered On starts by itself where the browser allows it. Most allow sound only after a click, tap
  // or key, so there it waits for the first one. The button's own press is left to the button, or it would
  // mute at once.
  if(on && !document.hidden) start().catch(()=>{})
  const wake=event=>{
    if(!button.contains(event.target) && on && ctx?.state!=='running' && navigator.userActivation?.isActive!==false) start().catch(()=>{})
  }
  for(const type of ['pointerdown','pointerup','keydown','click']) addEventListener(type,wake,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) stop()
    else if(on) start().catch(()=>{})
  })
  // Calls made before sound is allowed are dropped, never saved for later.
  const ready=()=>on && kit && ctx.state==='running' && !document.hidden
  window.Sound={
    impact:size=>{if(ready()) kit.impact(size)},
    cubes:(amount,dt)=>{if(ready()) kit.cubes(amount,dt)},
    drawer:opens=>{if(ready()) kit.drawer(opens)},
  }
}

// On a phone the button and the visitor count would lie over the page's right edge, so they step
// aside while the visitor scrolls down and return on the way up and at both ends.
let turn=0, away=false
addEventListener('scroll',()=>{
  const y=scrollY, end=document.documentElement.scrollHeight-innerHeight
  if(y<60 || y>end-60) away=false
  else if(Math.abs(y-turn)<12) return
  else away=y>turn
  turn=y
  document.body.classList.toggle('reading',away)
},{passive:true})
