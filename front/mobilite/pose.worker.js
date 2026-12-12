import { makeDetector } from './detector.js'

let detector
self.onmessage=async({data})=>{
  try{
    if(data.model){
      detector=await makeDetector(data.model,true)
      self.postMessage({ready:true})
    }else{
      const poses=detector.detectForVideo(data.image,data.time).landmarks
      self.postMessage({poses})
    }
  }catch{
    self.postMessage({failed:true})
  }finally{data.image?.close()}
}
