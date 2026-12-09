import type { SceneId } from './definitions';

const cache = new Map<SceneId, HTMLCanvasElement>();

function tree(context: CanvasRenderingContext2D, x: number, y: number): void {
  context.fillStyle = 'rgba(73, 52, 65, 0.18)';
  context.fillRect(x - 15, y + 20, 30, 5);
  context.fillStyle = '#77534b';
  context.fillRect(x - 3, y + 10, 6, 14);
  context.fillStyle = '#688665';
  context.fillRect(x - 13, y - 5, 26, 20);
  context.fillStyle = '#8daa77';
  context.fillRect(x - 9, y - 10, 18, 22);
  context.fillStyle = '#b3c68c';
  context.fillRect(x - 5, y - 7, 7, 6);
  context.fillStyle = '#91ad7b';
  context.fillRect(x + 5, y + 3, 5, 5);
}

function campus(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#9db984';
  context.fillRect(0, 0, 384, 224);
  for (let index = 0; index < 90; index += 1) {
    const x = (index * 53) % 384;
    const y = 12 + (index * 29) % 164;
    context.fillStyle = index % 3 ? '#a9c18b' : '#91af7d';
    context.fillRect(x, y, 2, 2);
  }
  context.fillStyle = '#d8bd9e';
  context.fillRect(0, 112, 384, 48);
  context.fillStyle = '#e2c8a9';
  for (let x = 0; x < 384; x += 32) context.fillRect(x, 112, 2, 48);
  context.fillStyle = '#c8a98b';
  context.fillRect(0, 158, 384, 2);
  context.fillStyle = '#bd776b';
  context.fillRect(0, 176, 384, 48);
  context.fillStyle = '#e8c7ae';
  for (let y = 184; y < 224; y += 12) context.fillRect(0, y, 384, 2);
  context.fillStyle = '#a96058';
  context.fillRect(0, 176, 384, 3);
  context.fillStyle = '#b96f61';
  context.fillRect(16, 16, 160, 48);
  context.fillStyle = '#a65e54';
  for (let y = 20; y < 56; y += 8) {
    context.fillRect(16, y, 160, 1);
    for (let x = 20 + (y % 16 ? 8 : 0); x < 176; x += 16) context.fillRect(x, y, 1, 8);
  }
  context.fillStyle = '#8f584f';
  context.fillRect(16, 56, 160, 8);
  context.fillStyle = '#d9e3d4';
  for (let x = 28; x < 168; x += 28) {
    context.fillRect(x, 26, 16, 16);
    context.fillStyle = '#7895a0';
    context.fillRect(x + 2, 28, 12, 12);
    context.fillStyle = '#a9c3c3';
    context.fillRect(x + 3, 29, 3, 9);
    context.fillStyle = '#d9e3d4';
  }
  context.fillStyle = '#f0e3c5';
  context.fillRect(192, 88, 56, 8);
  context.fillStyle = '#d4bda0';
  context.fillRect(194, 90, 52, 2);
  context.fillStyle = '#77534b';
  context.fillRect(198, 96, 4, 8);
  context.fillRect(238, 96, 4, 8);
  context.fillStyle = '#344d4d';
  context.fillRect(196, 42, 48, 18);
  context.fillStyle = '#f4c87a';
  context.font = '8px FusionPixel, monospace';
  context.fillText('08·04', 207, 54);
  for (const [x, y] of [[328, 40], [312, 92], [40, 100], [52, 186]]) tree(context, x, y);
}

function station(context: CanvasRenderingContext2D): void {
  const gradient = context.createLinearGradient(0, 0, 0, 224);
  gradient.addColorStop(0, '#d47f69');
  gradient.addColorStop(0.45, '#edc08f');
  gradient.addColorStop(1, '#c8a47f');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#e9b08a';
  context.fillRect(38, 14, 74, 4);
  context.fillRect(48, 10, 42, 4);
  context.fillStyle = '#f3c89a';
  context.fillRect(264, 22, 66, 3);
  context.fillStyle = '#665b67';
  context.fillRect(0, 20, 384, 44);
  context.fillStyle = '#3f414d';
  context.fillRect(0, 48, 384, 4);
  context.fillStyle = '#b5a190';
  for (let x = 0; x < 384; x += 20) context.fillRect(x, 52, 12, 4);
  context.fillStyle = '#d4b898';
  context.fillRect(0, 64, 384, 160);
  context.strokeStyle = '#ac8f76';
  for (let y = 80; y < 224; y += 16) {
    context.beginPath();
    context.moveTo(0, y + 0.5);
    context.lineTo(384, y + 0.5);
    context.stroke();
  }
  for (let x = 0; x < 384; x += 32) {
    context.fillStyle = '#c3a384';
    context.fillRect(x, 64, 1, 160);
  }
  context.fillStyle = '#f4c87a';
  context.fillRect(0, 62, 384, 3);
  context.fillStyle = '#fff0b8';
  for (let x = 8; x < 384; x += 24) context.fillRect(x, 68, 10, 2);
  context.fillStyle = '#384552';
  context.fillRect(80, 68, 56, 30);
  context.fillStyle = '#f4c87a';
  context.font = '8px FusionPixel, monospace';
  context.fillText('0804 次', 91, 82);
  context.fillStyle = '#fff7e9';
  context.fillText('奔向小杨', 91, 92);
  context.fillStyle = '#8a6d64';
  context.fillRect(286, 84, 64, 7);
  context.fillStyle = '#b48a70';
  context.fillRect(288, 85, 60, 2);
  context.fillStyle = '#6a5150';
  context.fillRect(292, 91, 5, 10);
  context.fillRect(339, 91, 5, 10);
  context.fillStyle = '#8e515c';
  context.fillRect(198, 116, 10, 12);
  context.fillStyle = '#e98394';
  context.fillRect(200, 113, 2, 4);
  context.fillRect(204, 111, 2, 6);
  context.fillStyle = '#688665';
  context.fillRect(201, 115, 2, 5);
}

function coast(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#79b9c0';
  context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#91c9ca';
  context.fillRect(0, 0, 384, 22);
  context.fillStyle = '#c9e1d5';
  context.fillRect(42, 12, 58, 4);
  context.fillRect(54, 8, 30, 4);
  context.fillRect(270, 24, 48, 3);
  context.fillStyle = '#e6c99f';
  context.fillRect(0, 80, 384, 144);
  context.fillStyle = '#d9ba91';
  for (let index = 0; index < 42; index += 1) context.fillRect((index * 47) % 384, 86 + (index * 31) % 130, 2, 1);
  context.fillStyle = '#b98869';
  context.fillRect(176, 0, 48, 112);
  context.fillStyle = '#d8b386';
  for (let y = 4; y < 108; y += 12) {
    context.fillRect(178, y, 44, 8);
    context.fillStyle = '#8c6c58';
    context.fillRect(181, y + 2, 1, 1);
    context.fillRect(217, y + 2, 1, 1);
    context.fillStyle = '#d8b386';
  }
  context.fillStyle = '#f1ddbd';
  context.fillRect(32, 84, 64, 42);
  context.fillStyle = '#9b6860';
  context.fillRect(28, 80, 72, 8);
  context.fillStyle = '#789fa0';
  context.fillRect(42, 94, 18, 16);
  context.fillStyle = '#b8d2c5';
  context.fillRect(44, 96, 4, 12);
  context.fillStyle = '#77534b';
  context.fillRect(70, 96, 14, 30);
  context.fillStyle = '#f4c87a';
  context.fillRect(74, 104, 5, 7);
  context.fillStyle = '#f0e9de';
  context.fillRect(286, 84, 52, 28);
  context.fillStyle = '#c78f99';
  context.fillRect(282, 80, 60, 6);
  context.fillStyle = '#f4c87a';
  for (let index = 0; index < 7; index += 1) context.fillRect(292 + index * 6, 92 + (index % 2) * 4, 3, 3);
  context.fillStyle = '#a56f55';
  context.fillRect(138, 154, 12, 22);
  context.fillStyle = '#d56f67';
  context.fillRect(136, 150, 16, 8);
  context.fillStyle = '#f7e9d0';
  context.fillRect(139, 152, 10, 2);
}

function starlight(context: CanvasRenderingContext2D): void {
  const gradient = context.createLinearGradient(0, 0, 0, 224);
  gradient.addColorStop(0, '#202943');
  gradient.addColorStop(0.7, '#414c6d');
  gradient.addColorStop(1, '#526071');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#2c3654';
  for (let index = 0; index < 32; index += 1) {
    const x = (index * 67) % 384;
    const y = (index * 29) % 86;
    context.fillRect(x, y, 1, 14);
  }
  context.fillStyle = '#303a50';
  context.beginPath();
  context.moveTo(0, 84);
  context.lineTo(48, 48);
  context.lineTo(94, 82);
  context.lineTo(152, 40);
  context.lineTo(220, 82);
  context.lineTo(282, 52);
  context.lineTo(348, 82);
  context.lineTo(384, 60);
  context.lineTo(384, 224);
  context.lineTo(0, 224);
  context.fill();
  context.fillStyle = '#6f625f';
  context.fillRect(0, 80, 384, 144);
  context.fillStyle = '#897268';
  for (let y = 84; y < 224; y += 12) context.fillRect(0, y, 384, 2);
  context.fillStyle = '#5c4f52';
  for (let x = 12; x < 384; x += 32) context.fillRect(x, 80, 2, 144);
  context.strokeStyle = '#493d4c';
  context.beginPath();
  context.moveTo(20, 78);
  context.quadraticCurveTo(192, 120, 364, 78);
  context.stroke();
}

export function sceneBackground(scene: SceneId): HTMLCanvasElement {
  const existing = cache.get(scene);
  if (existing) return existing;
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 224;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  if (scene === 'campus') campus(context);
  else if (scene === 'station') station(context);
  else if (scene === 'coast') coast(context);
  else starlight(context);
  cache.set(scene, canvas);
  return canvas;
}

export function backgroundCacheSize(): number {
  return cache.size;
}
