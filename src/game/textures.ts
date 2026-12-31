import * as THREE from 'three';
import type { BiomePalette } from './types';

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export interface TerrainTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export function createTerrainTextures(
  palette: BiomePalette,
  maxAnisotropy: number,
  seed: number,
  hasLavaCracks: boolean
): TerrainTextureSet {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base fill
  ctx.fillStyle = palette.groundBase;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Soft blotches for natural soil variation
  for (let i = 0; i < 420; i++) {
    const x = hash2d(i, 1, seed) * size;
    const y = hash2d(i, 2, seed) * size;
    const r = 14 + hash2d(i, 3, seed) * 58;
    const useAccent = hash2d(i, 4, seed) > 0.65;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const col = useAccent ? palette.groundAccent : palette.groundSecondary;
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.25 + hash2d(i, 5, seed) * 0.2;
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Bump modulation
    const bGrad = bCtx.createRadialGradient(x, y, 2, x, y, r * 0.9);
    bGrad.addColorStop(0, useAccent ? '#a8a8a8' : '#5e5e5e');
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.globalAlpha = 0.3;
    bCtx.fillStyle = bGrad;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    // Roughness variation (some patches damper/smoother)
    rCtx.globalAlpha = 0.2;
    rCtx.fillStyle = useAccent ? '#e8e8e8' : '#a8a8a8';
    rCtx.beginPath();
    rCtx.arc(x, y, r * 0.7, 0, Math.PI * 2);
    rCtx.fill();
  }

  ctx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Fine mineral grain & pebbles
  for (let i = 0; i < 4200; i++) {
    const x = hash2d(i, 11, seed) * size;
    const y = hash2d(i, 12, seed) * size;
    const s = 1 + hash2d(i, 13, seed) * 3.2;
    const bright = hash2d(i, 14, seed) > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, s, s);
    bCtx.fillStyle = bright ? '#c8c8c8' : '#404040';
    bCtx.fillRect(x, y, s, s);
  }

  // Subtle surface cracks / fissures
  let emissiveCanvas: HTMLCanvasElement | undefined;
  let eCtx: CanvasRenderingContext2D | undefined;
  if (hasLavaCracks) {
    emissiveCanvas = document.createElement('canvas');
    emissiveCanvas.width = size;
    emissiveCanvas.height = size;
    eCtx = emissiveCanvas.getContext('2d')!;
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, size, size);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.32)';
  bCtx.strokeStyle = '#202020';
  for (let i = 0; i < 24; i++) {
    let x = hash2d(i, 21, seed) * size;
    let y = hash2d(i, 22, seed) * size;
    const segs = 5 + Math.floor(hash2d(i, 23, seed) * 6);
    const isGlowing = hasLavaCracks && i % 2 === 0;

    ctx.lineWidth = isGlowing ? 2.4 : 1.1;
    bCtx.lineWidth = 2.0;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(x, y);
    bCtx.moveTo(x, y);
    if (isGlowing && eCtx) {
      eCtx.strokeStyle = palette.emissiveFloorColor ?? '#ff3d00';
      eCtx.lineWidth = 3.2;
      eCtx.shadowColor = palette.emissiveFloorColor ?? '#ff3d00';
      eCtx.shadowBlur = 10;
      eCtx.beginPath();
      eCtx.moveTo(x, y);
    }

    for (let s = 0; s < segs; s++) {
      x += (hash2d(i * 17 + s, 25, seed) - 0.5) * 44;
      y += (hash2d(i * 17 + s, 26, seed) - 0.5) * 44;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
      if (isGlowing && eCtx) eCtx.lineTo(x, y);
    }
    ctx.stroke();
    bCtx.stroke();
    if (isGlowing && eCtx) eCtx.stroke();
  }

  const configure = (canvas: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    tex.anisotropy = maxAnisotropy;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    bumpMap: configure(bumpCanvas, false),
    roughnessMap: configure(roughCanvas, false),
    emissiveMap: emissiveCanvas ? configure(emissiveCanvas, true) : undefined,
  };
}

export function createMetalPanelTexture(baseColor: string, hazardStripe = false, maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // Brushed metal streaks
  for (let i = 0; i < 600; i++) {
    const y = (i * 13.7) % size;
    const len = 30 + ((i * 29) % 140);
    const x = (i * 73) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, len, 1);
  }

  // Panel seam border
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Corner rivets
  const rivets = [
    [18, 18],
    [size - 18, 18],
    [18, size - 18],
    [size - 18, size - 18],
    [size / 2, 18],
    [size / 2, size - 18],
  ];
  for (const [rx, ry] of rivets) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(rx + 1, ry + 1, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(rx, ry, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hazardStripe) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, size - 42, size, 34);
    ctx.clip();
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, size - 42, size, 34);
    ctx.fillStyle = '#18181b';
    for (let x = -40; x < size + 40; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, size - 42);
      ctx.lineTo(x + 16, size - 42);
      ctx.lineTo(x - 6, size - 8);
      ctx.lineTo(x - 22, size - 8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHelipadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#2a2e33';
  ctx.fillRect(0, 0, size, size);

  // Subtle concrete grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Outer warning ring
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(c, c, 210, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.setLineDash([20, 14]);
  ctx.beginPath();
  ctx.arc(c, c, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Center tactical H
  ctx.fillStyle = 'rgba(234, 179, 8, 0.85)';
  ctx.fillRect(c - 72, c - 86, 26, 172);
  ctx.fillRect(c + 46, c - 86, 26, 172);
  ctx.fillRect(c - 50, c - 14, 100, 28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.7)');
  grad.addColorStop(0.5, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGlowSpriteTexture(colorHex: string): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;
  const col = new THREE.Color(colorHex);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createRadialGradient(c, c, 2, c, c, c);
  grad.addColorStop(0, `rgba(255,255,255,0.95)`);
  grad.addColorStop(0.25, `rgba(${r},${g},${b},0.75)`);
  grad.addColorStop(0.6, `rgba(${r},${g},${b},0.2)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(topHex: string, horizonHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 4;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, horizonHex);
  grad.addColorStop(1, horizonHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2b2e33';
  ctx.fillRect(0, 0, size, size);

  // Subtle asphalt grain
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.14)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Worn edge curbs
  ctx.fillStyle = 'rgba(217, 119, 6, 0.35)';
  ctx.fillRect(10, 0, 5, size);
  ctx.fillRect(size - 15, 0, 5, size);

  // Dashed center line
  ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
  for (let y = 12; y < size; y += 64) {
    ctx.fillRect(size / 2 - 4, y, 8, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingWallTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(x, y, 3, 2);
  }

  // Concrete horizontal floor slabs
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < size; y += 64) {
    ctx.fillRect(0, y, size, 6);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 6; y < size; y += 64) {
    ctx.fillRect(0, y, size, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

