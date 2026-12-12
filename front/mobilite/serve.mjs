import { createServer } from 'vite'
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const root=fileURLToPath(new URL('.',import.meta.url))
const dir=join(root,'public','pose')
await mkdir(dir,{recursive:true})
const model=join(dir,'full.task')
const valid=data=>createHash('sha256').update(data).digest('hex')==='5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1'
if(!valid(await readFile(model).catch(()=>Buffer.alloc(0)))){
  console.log('Téléchargement initial du modèle MediaPipe Pose Full…')
  const response=await fetch('https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task')
  if(!response.ok)throw Error('Modèle indisponible ('+response.status+')')
  const bytes=Buffer.from(await response.arrayBuffer())
  if(!valid(bytes))throw Error('Modèle MediaPipe invalide')
  await writeFile(model,bytes)
}
for(const variant of ['internal','module_internal','nosimd_internal']){
  for(const ext of ['wasm','js']){
    const name='vision_wasm_'+variant+'.'+ext
    await copyFile(join(root,'../node_modules/@mediapipe/tasks-vision/wasm',name),join(dir,name))
  }
}
await copyFile(join(root,'../public/favicon.svg'),join(root,'public/favicon.svg'))
const server=await createServer({root,configFile:false,server:{
  host:'localhost',port:5174,strictPort:true,
  headers:{'Permissions-Policy':'camera=(self), microphone=(), geolocation=()', 'Referrer-Policy':'no-referrer'},
  fs:{allow:[join(root,'..')]},
}})
await server.listen()
server.printUrls()
