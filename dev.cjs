// Local preview: rebuilds on save, then refreshes the open page.
const http=require('http'), fs=require('fs'), path=require('path'), os=require('os'), {spawn}=require('child_process')
const PORT=Number(process.env.PORT)||4173, OUTPUT='py-splash-v5.html'
const TYPES={'.ico':'image/x-icon','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webmanifest':'application/manifest+json','.pdf':'application/pdf','.mp3':'audio/mpeg'}
const pages=new Set()
const client=`<script>new EventSource('/reload').onmessage=()=>location.reload()</script>`

http.createServer((req,res)=>{
  const url=req.url.split('?')[0]
  if(url==='/reload') {
    res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'})
    res.write(':\n\n')
    pages.add(res)
    req.on('close',()=>pages.delete(res))
  } else if(url==='/') {
    res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'})
    res.end(fs.readFileSync(OUTPUT,'utf8')+client)
  } else if(TYPES[path.extname(url)] && !/\.\.|\\/.test(url) && fs.existsSync(path.join('public',url))) {
    res.writeHead(200,{'content-type':TYPES[path.extname(url)]})
    res.end(fs.readFileSync(path.join('public',url)))
  } else res.writeHead(404).end()
}).listen(PORT,'0.0.0.0',()=>{
  console.log('Preview: http://localhost:'+PORT)
  // a phone on the same Wi-Fi needs this computer's address; localhost there means the phone itself
  for(const [name,list] of Object.entries(os.networkInterfaces())) for(const {family,internal,address} of list)
    if(family==='IPv4' && !internal) console.log('On your phone: http://'+address+':'+PORT+' ('+name+')')
})

let timer, building=false, again=false
function build() {
  if(building) return void (again=true)
  building=true
  spawn(process.execPath,['build.cjs'],{stdio:'inherit'}).on('close',code=>{
    building=false
    console.log(new Date().toLocaleTimeString(),code ? 'Build failed. The page keeps the last good version.' : 'Rebuilt')
    if(!code) pages.forEach(page=>page.write('data: 1\n\n'))
    if(again) {again=false;build()}
  })
}
const source=name=>/\.(jsx?|tsx?|css)$/.test(name) || name==='splash.template.html'
const changed=(_,name)=>{
  if(!name || !source(path.basename(name))) return
  clearTimeout(timer)
  timer=setTimeout(build,120)
}
fs.watch('.',changed)
fs.watch('components',{recursive:true},changed)
build()
