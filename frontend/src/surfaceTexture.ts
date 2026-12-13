import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export type Finish = 'oak' | 'stone' | 'tile' | 'marble' | 'plaster' | 'grass' | 'fabric';
const cache = new Map<Finish, CanvasTexture>();

export function surfaceTexture(finish: Finish) {
  const existing = cache.get(finish);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  let seed = 13;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const data = ctx.createImageData(256, 256);
  const boards = Array.from({ length: 8 }, () => ({ tone: random() * 32, offset: random() * 220 }));
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    let value = 232 + (random() - 0.5) * 16;
    if (finish === 'oak') {
      const board = boards[y >> 5];
      const grain = Math.sin(y * 2.3 + Math.sin(x / 30 + board.offset) * 1.4) * 9;
      value += grain - board.tone - ((y % 32 === 0 || Math.abs(x - board.offset) < 1) ? 54 : 0);
    } else if (finish === 'stone' || finish === 'tile' || finish === 'marble') {
      const vein = Math.sin(x * 0.12 + y * 0.069 + 1.7 * Math.sin(y * 0.043));
      value += Math.sin(x * 0.039 - y * 0.047) * 8 - (vein > 0.88 ? (vein - 0.88) * 170 : 0);
      if (finish === 'tile') {
        const joint = (x + (y >= 128 ? 128 : 0)) % 256 < 2 || y % 128 < 2;
        value -= joint ? 48 : y >= 128 ? 10 : 0;
      }
    } else if (finish === 'grass') {
      value += (random() - 0.65) * 85 + Math.sin(x * 0.19 + y * 0.13) * 10;
    } else if (finish === 'fabric') {
      value -= (x % 4 === 0 || y % 4 === 0) ? 22 : 0;
    }
    const i = (y * 256 + x) * 4;
    data.data[i] = data.data[i + 1] = data.data[i + 2] = value;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  cache.set(finish, texture);
  return texture;
}
