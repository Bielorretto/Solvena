import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision'

export async function makeDetector(model,worker){
  const files=await FilesetResolver.forVisionTasks(location.origin+'/pose',worker)
  const create=delegate=>PoseLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:location.origin+'/pose/'+model+'.task',delegate},
    runningMode:'VIDEO',numPoses:2,minPoseDetectionConfidence:.6,
    minTrackingConfidence:.55,minPosePresenceConfidence:.6,
  })
  const gl=(worker?new OffscreenCanvas(2,2):document.createElement('canvas')).getContext('webgl2')
  const info=gl?.getExtension('WEBGL_debug_renderer_info')
  const software=info&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  if(gl&&!software){
    try{return await create('GPU')}catch{/* Utiliser le CPU si WebGL est indisponible. */}
  }
  return create('CPU')
}
