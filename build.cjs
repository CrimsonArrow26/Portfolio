const fs = require('fs')
const outputs = require('esbuild').buildSync({entryPoints:['reveal.jsx'],outfile:'portfolio.js',bundle:true,jsx:'automatic',minify:true,write:false}).outputFiles
const bundle=outputs.find(file=>file.path.endsWith('.js')).text
// The Resume button is in the page only while its file is in public/. The checks set RESUME and OUT to build both pages.
const resume=fs.existsSync(process.env.RESUME || 'public/Prathamesh-Yewale-Resume.pdf')
const template=fs.readFileSync('splash.template.html','utf8').replace(/.*<a class="resume".*\r?\n/g,line=>resume ? line : '')
function fontFace(family,weight,style) {
  const name=family.toLowerCase().replace(' ','-')
  const dir='node_modules/@fontsource/'+name
  const font=fs.readFileSync(dir+'/files/'+name+'-latin-'+weight+'-'+style+'.woff2','base64')
  const license=fs.readFileSync(dir+'/LICENSE','utf8')
  return `/* ${license} */ @font-face{font-family:${family};font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${font})}`
}
const notices=['LICENSE','NOTICE.md'].map(file=>fs.readFileSync('node_modules/react-isokit/'+file,'utf8')).join('\n')
const css='<style>/* Deploy Pipeline by @aadilghani1 (adapted)\n'+notices+' */'+fontFace('Orbitron',700,'normal')+fontFace('Orbitron',900,'normal')+fontFace('Bungee',400,'normal')+fontFace('Bungee Shade',400,'normal')+fontFace('Fraunces',500,'italic')+
  outputs.find(file=>file.path.endsWith('.css')).text+'</style>'
const footer=fs.readFileSync('footer-runtime.js','utf8')
fs.writeFileSync(process.env.OUT || 'py-splash-v5.html',template.replace(/<link href=.*Orbitron.*>/,()=>css).replace('/* bundle */',()=>bundle).replace('/* footer runtime */',()=>footer))

