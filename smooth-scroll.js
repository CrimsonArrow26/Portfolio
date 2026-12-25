// Eases the steps of a real mouse wheel on the window's own scroll position.
// Trackpads, touch, keys, zoom and inner scrollers keep the browser's behaviour.
import {spring} from 'framer-motion'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let glide=null, began=0, y=0, target=0, seen=0, smoothAt=-1e4, active=false

const stop=()=>{glide=null}
reduced.addEventListener('change',stop)
// The scene calls this at the start of each frame, so page and particles move together.
// True until the page has arrived.
window.glide=now=>{
  if(!glide) return false
  if(Math.abs(scrollY-seen)>2) {stop();return false}   // something else moved the page
  const {value,done}=glide.next(Math.max(0,now-began))
  y=done ? target : value
  scrollTo({top:y,behavior:'instant'})
  seen=scrollY
  if(done) stop()
  return !done
}

// A notch is a whole number of lines, or of 120 units with no sideways part. Display scale
// or page zoom can divide the 120, so 96 at 125% counts too.
const whole=units=>Math.abs(units)>=119 && Math.abs(units/120-Math.round(units/120))<.01
function notched(e) {
  if(e.deltaMode) return true
  if(!e.deltaX && (whole(e.wheelDeltaY) || whole(e.wheelDeltaY*devicePixelRatio))) return e.timeStamp-smoothAt>300
  smoothAt=e.timeStamp
  return false
}
function scrollsItself(el,delta) {
  for(;el && el!==document.body && el!==document.documentElement;el=el.parentElement) {
    const room=delta>0 ? el.scrollHeight-el.clientHeight-el.scrollTop>1 : el.scrollTop>0
    if(room && el.scrollHeight>el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true
  }
  return false
}
function wheel(e) {
  const real=notched(e)
  // The event that swaps the listener is still the browser's own to scroll.
  if(real!==active) {listen(real);return stop()}
  if(!real) return stop()
  if(!e.cancelable || e.defaultPrevented || !e.deltaY || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || reduced.matches ||
    !document.body.classList.contains('ready') || scrollsItself(e.target,e.deltaY)) return
  e.preventDefault()
  const now=performance.now(), delta=e.deltaY*[1,40,innerHeight][e.deltaMode]
  let velocity=0
  if(glide) {
    const past=Math.max(0,now-began)
    velocity=(glide.next(past+4).value-glide.next(past).value)*250
    y=glide.next(past).value
  } else y=target=scrollY
  // Turning round starts from here instead of paying off the old distance first.
  if((target-y)*delta<0) target=y
  target=Math.min(document.documentElement.scrollHeight-innerHeight,Math.max(0,target+delta))
  began=now
  seen=scrollY
  glide=spring({keyframes:[y,target],velocity,visualDuration:.26,bounce:0,restDelta:.5,restSpeed:8})
}
// A blocking listener slows trackpads down, so it is only in place for a real wheel.
function listen(real) {
  active=real
  removeEventListener('wheel',wheel)
  addEventListener('wheel',wheel,{passive:!real})
}
listen(true)
for(const name of ['pointerdown','keydown','click','focusin','hashchange','resize'])
  addEventListener(name,stop,{capture:true,passive:true})
