// Sound effects, made on the spot with Web Audio: a thump and an ink crack for impact frames,
// and wooden ticks while cubes fly. The button at the bottom right turns them on and off.
// Nothing is created while sound is off.
const START_ON=false     // for visitors who have not used the button yet
const KEY='py-sound'
const LOUD=.7            // volume of everything
const CEILING=.5         // nothing gets louder than this, times LOUD
const TICKS=38           // ticks a second while every cube is in the air
const GAP=.07, VOICES=4  // impacts: seconds between two, and how many may ring at once

const between=(a,b)=>a+Math.random()*(b-a)

// The sounds themselves. verify-sound.cjs also runs this without speakers, to measure it.
export function studio(ctx) {
  const rate=ctx.sampleRate
  const buffer=(seconds,wave)=>{
    const made=ctx.createBuffer(1,Math.ceil(seconds*rate),rate), data=made.getChannelData(0)
    for(let i=0;i<data.length;i++) data[i]=wave(i/rate)
    return made
  }
  const noise=buffer(.6,()=>between(-1,1))
  // Five small blocks of wood. Each starts and ends at zero, so none of them clicks.
  const blocks=[820,1040,1290,1560,1900].map(tone=>buffer(.05,t=>
    Math.min(1,t/.0006)*Math.min(1,(.05-t)/.01)*(Math.sin(2*Math.PI*tone*t)*Math.exp(-t/.007)
      +.45*Math.sin(2*Math.PI*tone*2.71*t)*Math.exp(-t/.0035)+.25*between(-1,1)*Math.exp(-t/.0015))))

  // Everything meets in a compressor, and a curve that bends flat at the ceiling.
  const bus=ctx.createDynamicsCompressor(), limit=ctx.createWaveShaper(), out=ctx.createGain()
  bus.threshold.value=-16; bus.knee.value=6; bus.ratio.value=12; bus.attack.value=.003; bus.release.value=.15
  limit.curve=Float32Array.from({length:2049},(_,i)=>{
    const x=i/1024-1, size=Math.abs(x), bend=CEILING*.6
    return Math.sign(x)*(size<bend ? size : bend+(CEILING-bend)*Math.tanh((size-bend)/(CEILING-bend)))
  })
  out.gain.value=LOUD
  bus.connect(limit).connect(out).connect(ctx.destination)

  function voice(source,at,length,volume,rise,filter) {
    const gain=ctx.createGain()
    gain.gain.setValueAtTime(0,at)
    gain.gain.linearRampToValueAtTime(volume,at+rise)
    gain.gain.exponentialRampToValueAtTime(volume/1000,at+length)
    gain.gain.linearRampToValueAtTime(0,at+length+.01)
    ;(filter ? source.connect(filter) : source).connect(gain).connect(bus)
    source.start(at,source.buffer ? between(0,.3) : undefined)
    source.stop(at+length+.015)
  }
  function tick(volume,at) {
    const source=ctx.createBufferSource(), gain=ctx.createGain()
    source.buffer=blocks[Math.floor(Math.random()*blocks.length)]
    source.playbackRate.value=between(.8,1.25)
    gain.gain.value=volume
    source.connect(gain).connect(bus)
    source.start(at)
  }

  let ringing=[], due=0
  return {
    out,
    // size: 0 to 1, from a click to the splash landing
    impact(size,at=ctx.currentTime) {
      ringing=ringing.filter(hit=>hit.end>at)
      if(ringing.length>=VOICES || ringing.some(hit=>Math.abs(at-hit.at)<GAP)) return
      const pitch=between(.9,1.12), long=.09+.2*size, loud=.03+.2*size
      ringing.push({at,end:at+long})
      const thump=ctx.createOscillator()
      thump.type='triangle'
      thump.frequency.setValueAtTime((250-80*size)*pitch,at)
      thump.frequency.exponentialRampToValueAtTime((82-32*size)*pitch,at+.08)
      voice(thump,at,long,loud,.002)
      const crack=ctx.createBufferSource(), band=ctx.createBiquadFilter()
      crack.buffer=noise
      band.type='bandpass'
      band.frequency.value=(2300-1100*size)*pitch
      band.Q.value=.7
      voice(crack,at,.04+.1*size,loud,.001,band)
      // Bigger impacts throw a few chips.
      for(let n=0;n<Math.round(size*5);n++) tick(loud*between(.2,.45),at+between(.04,.12+.12*size))
    },
    // amount: 0 to 1, how many cubes are in the air; dt: milliseconds since the last call
    cubes(amount,dt,at=ctx.currentTime) {
      due+=amount*TICKS*Math.min(dt,100)/1000
      for(;due>=1;due--) tick(between(.015,.055)*(.5+.5*amount),at+between(0,.05))
    },
  }
}

const Audio=window.AudioContext || window.webkitAudioContext
const button=document.getElementById('sound')
let on=START_ON, ctx, kit, rest
try { on=(localStorage.getItem(KEY) ?? (START_ON ? 'on' : 'off'))==='on' } catch {}

async function start() {
  clearTimeout(rest)
  if(!ctx) {
    ctx=new Audio()
    kit=studio(ctx)
  }
  if(ctx.state!=='running') await ctx.resume()
  if(on) kit.out.gain.setTargetAtTime(LOUD,ctx.currentTime,.005)
}
// Fades out within a few hundredths of a second. The context rests once every tail has ended.
function stop() {
  if(!ctx) return
  kit.out.gain.setTargetAtTime(0,ctx.currentTime,.01)
  clearTimeout(rest)
  rest=setTimeout(()=>ctx.suspend(),500)
}
function show() {
  button.setAttribute('aria-pressed',String(on))
  button.title=on ? 'Turn off sound effects' : 'Turn on sound effects'
}

if(button && !Audio) button.hidden=true
if(button && Audio) {
  show()
  button.addEventListener('click',()=>{
    on=!on
    try { localStorage.setItem(KEY,on ? 'on' : 'off') } catch {}
    show()
    if(on) start().then(()=>window.Sound.impact(.45)).catch(()=>{})
    else stop()
  })
  // Browsers allow sound only after a click, tap or key, so a remembered On waits for the first one.
  const wake=()=>{
    if(on && ctx?.state!=='running' && navigator.userActivation?.isActive!==false) start().catch(()=>{})
  }
  for(const type of ['pointerdown','pointerup','keydown','click']) addEventListener(type,wake,{capture:true,passive:true})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) stop()
    else if(on && ctx) start().catch(()=>{})
  })
  // Calls made before sound is allowed are dropped, never saved for later.
  const ready=()=>on && ctx?.state==='running' && !document.hidden
  window.Sound={
    impact:size=>{if(ready()) kit.impact(size)},
    cubes:(amount,dt)=>{if(ready()) kit.cubes(amount,dt)},
  }
}
