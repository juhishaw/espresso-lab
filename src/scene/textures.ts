/** Procedural textures, painted onto canvases at load. No image files. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

function paint(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Long wavy grain lines over plank tones. Drawn in grey so the material tints it. */
export function woodTexture(): CanvasTexture {
  const texture = paint(1024, 1024, (ctx) => {
    const planks = 5;
    const h = 1024 / planks;
    for (let p = 0; p < planks; p++) {
      const tone = 168 + ((p * 47) % 40);
      ctx.fillStyle = `rgb(${tone},${tone},${tone})`;
      ctx.fillRect(0, p * h, 1024, h);
      for (let i = 0; i < 70; i++) {
        const y = p * h + Math.random() * h;
        const dark = Math.random() > 0.35;
        ctx.strokeStyle = dark ? `rgba(40,30,25,${Math.random() * 0.22})` : `rgba(255,250,240,${Math.random() * 0.14})`;
        ctx.lineWidth = 0.5 + Math.random() * 2.2;
        ctx.beginPath();
        const wave = 2 + Math.random() * 6;
        const phase = Math.random() * 6;
        for (let x = 0; x <= 1024; x += 32) {
          const yy = Math.min(p * h + h - 2, Math.max(p * h + 1, y + Math.sin(x / 170 + phase) * wave));
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(15,10,8,.75)';
      ctx.fillRect(0, p * h, 1024, 2.5);
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Dark nameplate with pale lettering. */
export function plateTexture(text: string): CanvasTexture {
  return paint(1024, 160, (ctx) => {
    ctx.fillStyle = '#26282c';
    ctx.fillRect(0, 0, 1024, 160);
    ctx.fillStyle = '#d8cdb9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 78px "Bodoni Moda Variable", Didot, serif';
    ctx.letterSpacing = '14px';
    ctx.fillText(text, 518, 86, 940);
  });
}

/** Dial face for the pressure gauge: 0 to 16 bar, 9 marked. */
export function gaugeTexture(): CanvasTexture {
  return paint(256, 256, (ctx) => {
    ctx.fillStyle = '#f4ead8';
    ctx.fillRect(0, 0, 256, 256);
    ctx.translate(128, 128);
    for (let bar = 0; bar <= 16; bar++) {
      const a = gaugeAngle(bar);
      const major = bar % 4 === 0;
      ctx.strokeStyle = bar === 9 ? '#b0481c' : '#33241a';
      ctx.lineWidth = major || bar === 9 ? 6 : 3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 104, -Math.sin(a) * 104);
      ctx.lineTo(Math.cos(a) * (major ? 80 : 90), -Math.sin(a) * (major ? 80 : 90));
      ctx.stroke();
      if (major) {
        ctx.fillStyle = '#33241a';
        ctx.font = '600 28px Mukta, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(bar), Math.cos(a) * 58, -Math.sin(a) * 58);
      }
    }
  });
}

/** Needle angle in radians, anticlockwise from 3 o'clock. Sweeps 270°. */
export const gaugeAngle = (bar: number) => Math.PI * 1.25 - (bar / 16) * Math.PI * 1.5;

/** A soft round pool of light, for lamps shining on a wall. */
export function glowTexture(): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = 256;
  const ctx = el.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  // Falls off like light does, and reaches zero before the edge.
  for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgb(255 255 255 / ${((1 - i / 12) ** 2.2).toFixed(3)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new CanvasTexture(el);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Woven cloth, for bumps only: over and under, with the odd thicker thread. */
export function fabricTexture(): CanvasTexture {
  const texture = paint(256, 256, (ctx) => {
    ctx.fillStyle = '#777';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 4)
      for (let x = 0; x < 256; x += 4) {
        const tone = ((x + y) / 4) % 2 ? 150 : 92;
        const slub = Math.random() * 34;
        ctx.fillStyle = `rgb(${tone + slub},${tone + slub},${tone + slub})`;
        ctx.fillRect(x, y, 3.4, 3.4);
      }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(9, 7);
  return texture;
}

/** Pale travertine: soft clouds, and small dark pits in rows. Tinted by the material. */
export function stoneTexture(): CanvasTexture {
  const texture = paint(1024, 512, (ctx) => {
    ctx.fillStyle = '#d6d2cc';
    ctx.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 260; i++) {
      const [x, y, r] = [Math.random() * 1024, Math.random() * 512, 30 + Math.random() * 90];
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = Math.random() > 0.5 ? '255,250,240' : '150,140,128';
      g.addColorStop(0, `rgba(${tone},0.16)`);
      g.addColorStop(1, `rgba(${tone},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = `rgba(88,74,60,${0.15 + Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * 1024, Math.round(Math.random() * 26) * 20 + Math.random() * 7, 1 + Math.random() * 6, 0.8 + Math.random() * 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(9, 0.9);
  return texture;
}
