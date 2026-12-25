import {useEffect,useRef,useState} from 'react'
import './endorsements.css'

// Words from visitors that the owner approved in the Sheet. They are only ever rendered as text.
type Quote={name:string,role:string,text:string}
const isQuote=(q:any):q is Quote=>!!q && [q.name,q.role,q.text].every(v=>typeof v==='string') && !!q.name && !!q.text

export default function Endorsements() {
  const [quotes,setQuotes]=useState<Quote[]|null>(null)
  const place=useRef<HTMLDivElement>(null)

  useEffect(()=>{
    const sheet=document.querySelector<HTMLElement>('.board')?.dataset.scores
    if(!sheet || !place.current) return
    let gone=false
    const near=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting)) return
      near.disconnect()
      fetch(sheet+'?endorsements=1').then(r=>r.json()).then(got=>{
        // An older script has no endorsements, so there is nothing to invite people to.
        if(!gone && Array.isArray(got.endorsements)) setQuotes(got.endorsements.filter(isQuote).slice(0,12))
      }).catch(()=>{})
    },{rootMargin:'600px 0px'})
    near.observe(place.current)
    return ()=>{gone=true;near.disconnect()}
  },[])

  if(!quotes) return <div ref={place} className="en-place" aria-hidden="true"/>
  return <section className="en" aria-labelledby="en-title">
    <h3 id="en-title">Endorsements</h3>
    {quotes.length>0 && <ul>
      {quotes.map((quote,i)=><li key={i}>
        <figure>
          <blockquote><p>{quote.text}</p></blockquote>
          <figcaption><strong>{quote.name}</strong>{quote.role && <span>{quote.role}</span>}</figcaption>
        </figure>
      </li>)}
    </ul>}
    {/* The contact form takes this link over; without it, it is an ordinary mail link. */}
    <div className="en-ask">
      <p><strong>Worked with me?</strong> Write a few words about it. I'll show them here once I've approved them.</p>
      <a href={document.querySelector<HTMLAnchorElement>('a[href^="mailto:"]')?.href} data-endorse="">Write an endorsement</a>
    </div>
  </section>
}
