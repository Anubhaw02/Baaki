export const guestSampleRate = 16000
export const maxGuestSeconds = 28
const maxFrames = guestSampleRate * maxGuestSeconds

export function guestWave(samples) {
  const frames = Math.min(samples.length, maxFrames)
  const data = new ArrayBuffer(44 + frames * 2)
  const bytes = new DataView(data)
  const tag = (offset, name) => {
    for (let i = 0; i < name.length; i++) bytes.setUint8(offset + i, name.charCodeAt(i))
  }
  tag(0, 'RIFF')
  bytes.setUint32(4, data.byteLength - 8, true)
  tag(8, 'WAVE')
  tag(12, 'fmt ')
  bytes.setUint32(16, 16, true)
  bytes.setUint16(20, 1, true)
  bytes.setUint16(22, 1, true)
  bytes.setUint32(24, guestSampleRate, true)
  bytes.setUint32(28, guestSampleRate * 2, true)
  bytes.setUint16(32, 2, true)
  bytes.setUint16(34, 16, true)
  tag(36, 'data')
  bytes.setUint32(40, frames * 2, true)
  for (let i = 0; i < frames; i++) {
    bytes.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true)
  }
  return data
}

export function isGuestWave(buffer) {
  if (
    !(buffer instanceof Uint8Array) ||
    buffer.length < 46 ||
    buffer.length > 44 + maxFrames * 2 ||
    buffer.length % 2 !== 0
  )
    return false
  const expected = new Uint8Array(guestWave(new Float32Array(1)), 0, 44)
  const bytes = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  if (bytes.getUint32(4, true) !== buffer.length - 8 || bytes.getUint32(40, true) !== buffer.length - 44) {
    return false
  }
  return expected.every((byte, index) => (index >= 4 && index < 8) || index >= 40 || byte === buffer[index])
}
