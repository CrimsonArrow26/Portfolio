import {type FocusEvent,type FormEvent,type MouseEvent,useEffect,useRef,useState} from 'react'
import {flushSync} from 'react-dom'
import './contact-form.css'

// Every mail link opens this dialog, because a mail link does nothing on a device without a mail app
// and a page cannot tell. It shows the form once the Sheet says its script can take messages.
// Until then, or if it cannot be reached, it shows other ways to write.
type Kind='message'|'endorsement'
type Fields={name:string,email:string,role:string,text:string}
type Name=keyof Fields
const EMPTY:Fields={name:'',email:'',role:'',text:''}
const DRAFT='py-contact'
const ORDER:Name[]=['name','email','role','text']
const MAX:Fields={name:'60',email:'120',role:'80',text:'2000'}
const EMAIL=/^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[^\s@<>(),;:".]+$/
const sheetUrl=()=>document.querySelector<HTMLElement>('.board')?.dataset.scores ?? ''

// The same rules as leaderboard/Code.gs, which checks again.
function problem(field:Name,value:string,kind:Kind) {
  const v=value.trim()
  if(field==='name') return v ? '' : 'Add your name.'
  if(field==='role') return kind==='message' || v ? '' : 'Add how you know me.'
  if(field==='email') return (kind==='endorsement' && !v) || EMAIL.test(v) ? '' : 'Use an address like name@example.com.'
  return v.length>=10 ? '' : 'Write at least 10 characters.'
}
function draft():{kind:Kind,fields:Fields} {
  try {
    const kept=JSON.parse(sessionStorage.getItem(DRAFT) ?? '')
    return {kind:kept.kind==='endorsement' ? 'endorsement' : 'message',fields:{...EMPTY,...kept.fields}}
  } catch(e) { return {kind:'message',fields:EMPTY} }
}

export default function ContactForm() {
  const [kind,setKind]=useState<Kind>(()=>draft().kind)
  const [fields,setFields]=useState<Fields>(()=>draft().fields)
  const [errors,setErrors]=useState<Partial<Fields>>({})
  const [status,setStatus]=useState<'idle'|'sending'|'sent'|'failed'>('idle')
  const [refusal,setRefusal]=useState('')
  const [address,setAddress]=useState('')
  const [copied,setCopied]=useState('')
  const [ways,setWays]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null), done=useRef<HTMLButtonElement>(null)
  const busy=useRef(false), dirty=useRef(new Set<Name>()), pressed=useRef(false)
  const state=useRef(status)
  state.current=status
  const started=useRef(false)
  started.current=Object.values(fields).some(Boolean)

  useEffect(()=>{
    let takes=false, idle=0
    function open(e:globalThis.MouseEvent) {
      const link=(e.target as Element).closest?.<HTMLAnchorElement>('a[href^="mailto:"]')
      const box=dialog.current
      // The dialog's own mail link is let through.
      if(!link || !box || box.contains(link) || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      const endorse='endorse' in link.dataset
      // Drawn at once, so the right thing is there to focus. An answer that comes later waits for the next opening.
      flushSync(()=>{
        setAddress(decodeURIComponent(link.href.slice(7).split('?')[0]))
        setCopied('')
        if(state.current!=='sending') {
          setWays(!takes && !endorse)
          if(endorse) setKind('endorsement')
          else if(!started.current) setKind('message')
          setStatus('idle');setRefusal('');setErrors({});dirty.current.clear()}
      })
      // Closing hands focus back to the link by itself, at once. Doing it on the close event, which comes
      // later, could pull a visitor back who had already moved on. Safari does not focus a clicked link.
      if(!box.open) {link.focus({preventScroll:true});box.showModal();document.documentElement.dataset.writing=''}
      // Straight to typing with a mouse; on touch the keyboard waits until a field is tapped.
      box.querySelector<HTMLElement>(matchMedia('(pointer:fine)').matches ? '.cf-ways button,[name=name]' : '.cf-ways button,[name=kind]:checked')?.focus()
    }
    document.addEventListener('click',open)
    const ask=()=>{
      const sheet=sheetUrl()
      if(!sheet) return
      fetch(sheet+'?views=1').then(r=>r.json()).then(got=>{takes=got.forms===true}).catch(()=>{})
    }
    const soon=()=>{idle=typeof window.requestIdleCallback==='function' ? requestIdleCallback(ask,{timeout:2000}) : window.setTimeout(ask,200)}
    if(document.body.classList.contains('ready')) soon()
    else addEventListener('splash:done',soon,{once:true})

    // The wheel stays inside the dialog: smooth-scroll.js would otherwise move the page behind it.
    const box=dialog.current!
    const keep=(e:Event)=>e.stopPropagation()
    box.addEventListener('wheel',keep,{passive:true})
    // Marks the page while the dialog is open. A :has() rule would restyle the page at every change in it.
    const closed=()=>{delete document.documentElement.dataset.writing}
    box.addEventListener('close',closed)
    // A phone keyboard covers the page without resizing it, so follow the part still visible.
    const view=window.visualViewport
    const fit=()=>{box.style.setProperty('--cf-view',view!.height+'px');box.style.setProperty('--cf-top',view!.offsetTop+'px')}
    if(view) {fit();view.addEventListener('resize',fit);view.addEventListener('scroll',fit)}
    return ()=>{
      window.cancelIdleCallback?.(idle)
      removeEventListener('splash:done',soon)
      document.removeEventListener('click',open)
      box.removeEventListener('wheel',keep)
      box.removeEventListener('close',closed)
      closed()
      view?.removeEventListener('resize',fit)
      view?.removeEventListener('scroll',fit)
    }
  },[])

  useEffect(()=>{
    try {
      if(Object.values(fields).some(Boolean)) sessionStorage.setItem(DRAFT,JSON.stringify({kind,fields}))
      else sessionStorage.removeItem(DRAFT)
    } catch(e) {}
  },[kind,fields])
  useEffect(()=>{if(status==='sent') done.current?.focus()},[status])

  const close=()=>dialog.current?.close()
  const outside=(e:MouseEvent)=>{
    const r=dialog.current!.getBoundingClientRect()
    return e.target===dialog.current && (e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom)
  }
  function choose(next:Kind) {
    setKind(next);setErrors({});setRefusal('')
    if(status==='failed') setStatus('idle')
  }
  async function send(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(busy.current) return
    const form=e.currentTarget
    const wrong:Partial<Fields>={}
    for(const field of ORDER) if(field!=='role' || kind==='endorsement') {
      const found=problem(field,fields[field],kind)
      if(found) wrong[field]=found
    }
    setErrors(wrong)
    const first=ORDER.find(field=>wrong[field])
    if(first) return form.querySelector<HTMLElement>(`[name=${first}]`)?.focus()
    busy.current=true
    setStatus('sending');setRefusal('');setCopied('')
    const website=(form.elements.namedItem('website') as HTMLInputElement).value
    const message={kind,...fields,role:kind==='endorsement' ? fields.role : '',website}
    const giveUp=new AbortController(), timer=window.setTimeout(()=>giveUp.abort(),30000)
    try {
      const got=await (await fetch(sheetUrl(),{method:'POST',body:JSON.stringify({message}),signal:giveUp.signal})).json()
      if(got.sent===true) {
        try {sessionStorage.removeItem(DRAFT)} catch(e) {}
        setFields(EMPTY);dirty.current.clear();setStatus('sent')
      } else {setRefusal(typeof got.error==='string' ? got.error : '');setStatus('failed')}
    } catch(err) {setStatus('failed')}
    clearTimeout(timer)
    busy.current=false
  }
  async function copy() {
    try {await navigator.clipboard.writeText(address);setCopied('Copied')} catch(e) {setCopied('Select the address to copy it')}
  }

  function field(name:Name,label:string,extra:Record<string,unknown>={}) {
    const Tag:any=name==='text' ? 'textarea' : 'input'
    const error=errors[name]
    return <div className="cf-field">
      <label htmlFor={'cf-'+name}>{label}</label>
      <Tag id={'cf-'+name} name={name} value={fields[name]} maxLength={+MAX[name]} readOnly={status==='sending'}
        aria-invalid={error ? true : undefined} aria-describedby={error ? `cf-${name}-error` : undefined}
        onChange={(e:FormEvent<HTMLInputElement>)=>{
          const value=e.currentTarget.value
          dirty.current.add(name)
          setFields(old=>({...old,[name]:value}))
          setErrors(old=>({...old,[name]:''}))
        }}
        onBlur={(e:FocusEvent)=>{
          // An untouched empty field is left alone until sending, and nothing shifts under a click on Close.
          if(!dirty.current.has(name) || (e.relatedTarget as Element|null)?.matches('.cf-close')) return
          setErrors(old=>({...old,[name]:problem(name,fields[name],kind)}))
        }} {...extra}/>
      {error && <p className="cf-error" id={`cf-${name}-error`}>{error}</p>}
    </div>
  }

  const endorsing=kind==='endorsement'
  const copyAddress=<>
    <button type="button" onClick={copy}>{copied==='Copied' ? 'Copied' : 'Copy address'}</button>
    <p role="status" className={copied==='Copied' || !copied ? 'gh-sr' : undefined}>{copied}</p>
  </>
  return <dialog ref={dialog} className="cf" aria-labelledby="cf-title"
    onPointerDown={e=>{pressed.current=outside(e)}}
    onClick={e=>{if(pressed.current && outside(e)) close()}}>
    <div className="cf-head">
      <h2 id="cf-title">{ways ? 'Email me' : endorsing ? 'Write an endorsement' : 'Send me a message'}</h2>
      <button type="button" className="cf-close" aria-label="Close" onClick={close}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>
      </button>
    </div>
    <div className="cf-body">
      {ways ? <div className="cf-ways">
        <p>My address is <span className="cf-address">{address}</span></p>
        {copyAddress}
        <a href={'https://mail.google.com/mail/?view=cm&fs=1&to='+encodeURIComponent(address)} target="_blank" rel="noopener">
          Open in Gmail<span className="gh-sr"> (new tab)</span></a>
        <a href={'mailto:'+address}>Open mail app</a>
        <p>If the mail app does not open, this device has none set up. Copy the address or use Gmail instead.</p>
      </div> : status==='sent' ? <div className="cf-done">
        <p role="status">{endorsing ? 'Endorsement sent. Thank you. I\'ll show it here once I\'ve approved it.' : 'Message sent. Thank you.'}</p>
        <button type="button" ref={done} className="cf-send" onClick={close}>Close</button>
      </div> : <form noValidate onSubmit={send}>
        <fieldset className="cf-kinds">
          <legend>What would you like to send?</legend>
          {(['message','endorsement'] as Kind[]).map(k=><label key={k}>
            <input type="radio" name="kind" value={k} checked={kind===k} disabled={status==='sending' && kind!==k} onChange={()=>choose(k)}/>
            <span>{k==='message' ? 'Message' : 'Endorsement'}</span>
          </label>)}
        </fieldset>
        {field('name','Name',{type:'text',autoComplete:'name'})}
        {field('email',endorsing ? 'Email (optional)' : 'Email',{type:'email',autoComplete:'email',spellCheck:false})}
        {endorsing && field('role','How you know me',{type:'text',placeholder:'e.g. Teammate at a hackathon'})}
        {field('text',endorsing ? 'Endorsement' : 'Message',{rows:4})}
        <input className="cf-web" name="website" type="text" tabIndex={-1} aria-hidden="true" autoComplete="off" defaultValue=""/>
        <p className="cf-privacy">{endorsing ? 'I\'ll show your name, role and words here once I\'ve approved them. Your email stays private.'
          : 'Goes to my private Google Sheet and inbox. Only I can read it.'}</p>
        {status==='failed' && <div className="cf-failed" role="alert">
          <p><strong>Your {kind} was not sent.</strong> {refusal || 'Your words are still here.'}</p>
          <p>You can also email <span className="cf-address">{address}</span></p>
          {copyAddress}
        </div>}
        <button className="cf-send" aria-disabled={status==='sending'}>
          {status==='sending' ? 'Sending '+kind+'…' : status==='failed' ? 'Try again' : 'Send '+kind}
        </button>
      </form>}
    </div>
  </dialog>
}
