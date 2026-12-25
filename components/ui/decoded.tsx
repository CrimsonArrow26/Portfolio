// Section titles and labels decode from code symbols the first time they are a fifth of the way up the screen.
import DecryptedText from './decrypted-text'
import './decoded.css'

export default function Decoded({text,speed=35,face}:{text:string,speed?:number,face?:boolean}) {
  return <><DecryptedText text={text} animateOn="view" viewMargin="0px 0px -20% 0px" sequential speed={speed}
    characters="/<>[]{}#+=01" encryptedClassName="decoding"/>
    {face && <span className="title-face" aria-hidden="true">{text}</span>}</>
}
