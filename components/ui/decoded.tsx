// Section titles and labels decode from code symbols the first time they come into view.
import DecryptedText from './decrypted-text'
import './decoded.css'

export default function Decoded({text,speed=35,face}:{text:string,speed?:number,face?:boolean}) {
  return <><DecryptedText text={text} animateOn="view" sequential speed={speed}
    characters="/<>[]{}#+=01" encryptedClassName="decoding"/>
    {face && <span className="title-face" aria-hidden="true">{text}</span>}</>
}
