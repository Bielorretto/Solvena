import test from 'node:test'
import assert from 'node:assert/strict'
import { cameraOptions, minimizeZoom } from './camera.js'

test('capture native préférée, format au choix et pas de micro', () => {
  const {video,audio}=cameraOptions('4:3',{zoom:true,resizeMode:true})
  assert.equal(audio,false)
  assert.equal(video.zoom,true)
  assert.deepEqual(video.advanced,[{resizeMode:'none'}])
  assert.equal(video.aspectRatio.ideal,4/3)
  assert.equal(video.width.ideal/video.height.ideal,4/3)
  const fallback=cameraOptions('16:9').video
  assert.equal(fallback.aspectRatio.ideal,16/9)
  assert.equal(fallback.width.ideal/fallback.height.ideal,16/9)
  assert.ok(!('advanced' in fallback || 'zoom' in fallback))
})

test('utilise le minimum annoncé par la caméra et évite de le réappliquer',async()=>{
  let zoom=2, calls=0
  const track={
    getCapabilities:()=>({zoom:{min:0.5,max:3}}),
    getSettings:()=>({zoom}),
    async applyConstraints({advanced}){calls++;zoom=advanced[0].zoom},
  }
  assert.equal(await minimizeZoom(track),true)
  assert.equal(zoom,0.5)
  assert.equal(await minimizeZoom(track),true)
  assert.equal(calls,1)
})

test('les caméras fixes, les refus et les réglages ignorés restent utilisables',async()=>{
  const track={
    getCapabilities:()=>({zoom:{min:100,max:200}}),
    getSettings:()=>({zoom:120}),
    async applyConstraints(){},
  }
  assert.equal(await minimizeZoom({}),false)
  assert.equal(await minimizeZoom(track),false)
  track.applyConstraints=async()=>{throw Error('refus')}
  assert.equal(await minimizeZoom(track),false)
})
