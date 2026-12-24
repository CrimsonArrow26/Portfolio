// Section titles and labels decode from code symbols the first time they come into view.
import DecryptedText from './decrypted-text'
import './decoded.css'

export default function Decoded({text,speed=35}:{text:string,speed?:number}) {
  return <DecryptedText text={text} animateOn="view" sequential speed={speed}
    characters="/<>[]{}#+=01" encryptedClassName="decoding"/>
}
