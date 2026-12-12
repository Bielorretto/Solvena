// Adaptation locale du suivi. Le modèle est initialisé indépendamment de la caméra.
const model = 'full'
const modelFailure = 'Le modèle de suivi ne répond pas. Fermez les autres applications puis réessayez.'
const videoFailure = 'La caméra ne fournit plus d’images. Fermez Caméra Windows puis réessayez.'

// Préférer un mode natif. Le format reste un souhait, car certaines webcams
// ne proposent qu'un seul ratio et leur champ optique n'est pas mesurable ici.
export function cameraOptions(format, supported = {}) {
  const wide = format === '16:9'
  return {
    audio: false,
    video: {
      facingMode: 'user',
      width: { ideal: wide ? 1280 : 960 },
      height: { ideal: 720 },
      aspectRatio: { ideal: wide ? 16/9 : 4/3 },
      frameRate: { ideal: 30 },
      ...(supported.resizeMode && { advanced: [{ resizeMode: 'none' }] }),
      ...(supported.zoom && { zoom: true }),
    }
  }
}

export async function minimizeZoom(track) {
  try {
    const min = track.getCapabilities?.().zoom?.min
    if (!Number.isFinite(min) || track.readyState === 'ended') return false
    if (track.getSettings?.().zoom !== min) {
      await track.applyConstraints({ advanced: [{ zoom: min }] })
    }
    // Une contrainte facultative peut être ignorée sans lever d'erreur.
    return track.getSettings?.().zoom === min
  } catch {
    // Le suivi reste possible avec un objectif fixe ou un pilote sans réglage.
    return false
  }
}

function createWorker() {
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap !== 'function') return null
  let worker
  try {
    worker = new Worker(new URL('./pose.worker.js', import.meta.url), { type: 'module' })
    const ready = new Promise((resolve, reject) => {
      const fail = () => reject(new Error(modelFailure))
      worker.onerror = fail
      worker.onmessage = ({ data }) => data.ready ? resolve() : fail()
      worker.postMessage({ model })
    })
    // L'écran d'accueil peut rester ouvert sans jamais demander la caméra.
    ready.catch(() => worker.terminate())
    return { worker, ready }
  } catch {
    worker?.terminate()
    return null
  }
}

let warm = createWorker()
const expiry = warm && setTimeout(() => {
  warm?.worker.terminate()
  warm = null
}, 90000)

export function trackVideo(video, onFrame, onError) {
  clearTimeout(expiry)
  let instance = warm || createWorker()
  warm = null
  let detector, animation, stopped = false, busy = false
  let seen = -1, sent = 0, last = 0, width = 0, height = 0
  let usingFallback = false
  let deadline = setTimeout(() => fail(modelFailure), 15000)

  function dispose() {
    if (stopped) return
    stopped = true
    clearTimeout(deadline)
    cancelAnimationFrame(animation)
    instance?.worker.terminate()
    detector?.close()
  }
  function fail(reason) {
    if (stopped) return
    dispose()
    onError(reason)
  }
  function receive(poses) {
    if (stopped) return
    busy = false
    clearTimeout(deadline)
    const fps = last && sent > last ? Math.round(1000 / (sent - last)) : 0
    last = sent
    onFrame({ poses, time: sent, width, height, fps })
  }
  async function fallback() {
    if (stopped || usingFallback) return
    usingFallback = true
    instance?.worker.terminate()
    instance = null
    cancelAnimationFrame(animation)
    busy = false
    try {
      const local = await (await import('./detector.js')).makeDetector(model, false)
      if (stopped) { local.close(); return }
      detector = local
      animation = requestAnimationFrame(tick)
    } catch { fail(modelFailure) }
  }
  // Ne pas dépendre de captureTime ou de requestVideoFrameCallback. Un seul
  // traitement en vol et aucune file d'attente si la webcam est plus rapide.
  function tick() {
    if (stopped) return
    animation = requestAnimationFrame(tick)
    if (busy || video.readyState < 2 || !video.videoWidth || !video.videoHeight) return
    const frame = video.currentTime
    const now = performance.now()
    if (frame === seen || now - sent < 40) return
    seen = frame
    sent = now
    width = video.videoWidth
    height = video.videoHeight
    busy = true
    if (instance) {
      const current = instance
      const size = width > 960
        ? { resizeWidth:960, resizeHeight:Math.round(960*height/width), resizeQuality:'low' }
        : {}
      createImageBitmap(video,size).then(image => {
        if (stopped || current !== instance) { image.close(); return }
        try { current.worker.postMessage({ image, time: now }, [image]) }
        catch { image.close(); fallback() }
      }).catch(fallback)
    } else {
      try { receive(detector.detectForVideo(video, now).landmarks) }
      catch { fail(videoFailure) }
    }
  }
  if (instance) {
    instance.ready.then(() => {
      if (stopped) return
      instance.worker.onerror = fallback
      instance.worker.onmessage = ({ data }) => data.failed ? fallback() : receive(data.poses)
      animation = requestAnimationFrame(tick)
    }, fallback)
  } else fallback()
  return dispose
}
