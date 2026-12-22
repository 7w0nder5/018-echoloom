import test from 'node:test'
import assert from 'node:assert/strict'
import { FIXED_FORMAT, interpolateQ8, delaySumFrame } from '../src/fixed.mjs'

const frame=(sample0,sample1=sample0,fractionQ8=Array(8).fill(0))=>({sample0,sample1,fractionQ8})

test('fixed format exactly matches the default RTL widths',()=>{
  assert.deepEqual(FIXED_FORMAT,{channels:8,sampleBits:16,fractionBits:8,fractionScale:256,accumulatorBits:19})
})

test('Q0.8 interpolation preserves endpoints and rounds half away from zero',()=>{
  assert.equal(interpolateQ8(123,-300,0),123)
  assert.equal(interpolateQ8(0,1,128),1)
  assert.equal(interpolateQ8(0,-1,128),-1)
  assert.equal(interpolateQ8(-32768,32767,255),32511)
})

test('eight channels sum in channel order without default-width overflow',()=>{
  const result=delaySumFrame(frame([100,200,300,400,-100,-200,-300,-400]))
  assert.deepEqual([...result.interpolated],[100,200,300,400,-100,-200,-300,-400])
  assert.deepEqual({sum:result.sum,overflow:result.overflow},{sum:0,overflow:false})
})

test('narrow accumulator saturates positive and negative totals',()=>{
  const positive=delaySumFrame(frame(Array(8).fill(32767)),{accumulatorBits:16})
  assert.equal(positive.sum,32767); assert.equal(positive.overflow,true)
  const negative=delaySumFrame(frame(Array(8).fill(-32768)),{accumulatorBits:16})
  assert.equal(negative.sum,-32768); assert.equal(negative.overflow,true)
})

test('mixed fractions return the exact per-channel bit model',()=>{
  const result=delaySumFrame(frame(
    [-9,10,20,30,40,50,60,70],
    [9,-10,21,29,0,100,-60,71],
    [128,128,128,128,64,192,255,1]
  ))
  assert.deepEqual([...result.interpolated],[0,0,21,30,30,88,-60,70])
  assert.equal(result.sum,179)
})

test('invalid structure, dimensions, values, and options fail explicitly',()=>{
  assert.throws(()=>interpolateQ8(0,0,256),RangeError)
  assert.throws(()=>delaySumFrame({sample0:[],sample1:[],fractionQ8:[]}),RangeError)
  assert.throws(()=>delaySumFrame({...frame(Array(8).fill(0)),extra:1}),RangeError)
  assert.throws(()=>delaySumFrame(frame(Array(8).fill(0)),{accumulatorBits:1}),RangeError)
  assert.throws(()=>delaySumFrame(frame(Array(8).fill(0)),{extra:19}),RangeError)
})
