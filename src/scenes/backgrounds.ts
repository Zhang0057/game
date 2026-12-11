import type { SceneId } from './definitions';

const cache = new Map<SceneId, HTMLCanvasElement>();
const tileAtlases = new Map<SceneId, HTMLImageElement>();
export function registerTileAtlas(scene: SceneId, image: HTMLImageElement): void {
  tileAtlases.set(scene, image);
  cache.delete(scene);
}
function tile(context: CanvasRenderingContext2D, scene: SceneId, index: number, x: number, y: number): void {
  const atlas = tileAtlases.get(scene);
  if (atlas) context.drawImage(atlas, (index % 8) * 16, Math.floor(index / 8) * 16, 16, 16, x, y, 16, 16);
}
function text(context: CanvasRenderingContext2D, value: string, x: number, y: number, color = '#f7e9d0', size = 8): void {
  context.fillStyle = color;
  context.font = `${size}px FusionPixel, monospace`;
  context.fillText(value, x, y);
}
function tree(context: CanvasRenderingContext2D, x: number, y: number, autumn = false): void {
  context.fillStyle = 'rgba(73,52,65,.18)'; context.fillRect(x - 15, y + 20, 30, 5);
  context.fillStyle = '#77534b'; context.fillRect(x - 3, y + 10, 6, 14);
  context.fillStyle = autumn ? '#a27c56' : '#688665'; context.fillRect(x - 13, y - 5, 26, 20);
  context.fillStyle = autumn ? '#c7a16d' : '#8daa77'; context.fillRect(x - 9, y - 10, 18, 22);
  context.fillStyle = autumn ? '#e1bc80' : '#b3c68c'; context.fillRect(x - 5, y - 7, 7, 6);
}
function house(context: CanvasRenderingContext2D, x: number, y: number, w: number, color: string, roof: string): void {
  context.fillStyle = roof; context.fillRect(x - 4, y, w + 8, 8);
  context.fillStyle = color; context.fillRect(x, y + 8, w, 48);
  context.fillStyle = '#668893';
  for (let wx = x + 8; wx < x + w - 8; wx += 24) { context.fillRect(wx, y + 17, 14, 16); context.fillStyle = '#b8d2c5'; context.fillRect(wx + 2, y + 19, 3, 11); context.fillStyle = '#668893'; }
  context.fillStyle = '#77534b'; context.fillRect(x + w / 2 - 8, y + 30, 16, 26);
}
function campus(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#9db984'; context.fillRect(0, 0, 384, 224);
  for (let index = 0; index < 90; index += 1) { context.fillStyle = index % 3 ? '#a9c18b' : '#91af7d'; context.fillRect((index * 53) % 384, 12 + (index * 29) % 164, 2, 2); }
  context.fillStyle = '#d8bd9e'; context.fillRect(0, 112, 384, 48);
  context.fillStyle = '#e2c8a9'; for (let x = 0; x < 384; x += 32) context.fillRect(x, 112, 2, 48);
  context.fillStyle = '#c8a98b'; context.fillRect(0, 158, 384, 2);
  context.fillStyle = '#bd776b'; context.fillRect(0, 176, 384, 48);
  context.fillStyle = '#e8c7ae'; for (let y = 184; y < 224; y += 12) context.fillRect(0, y, 384, 2);
  context.fillStyle = '#b96f61'; context.fillRect(16, 16, 160, 48);
  context.fillStyle = '#a65e54';
  for (let y = 20; y < 56; y += 8) { context.fillRect(16, y, 160, 1); for (let x = 20 + (y % 16 ? 8 : 0); x < 176; x += 16) context.fillRect(x, y, 1, 8); }
  context.fillStyle = '#8f584f'; context.fillRect(16, 56, 160, 8);
  for (let x = 28; x < 168; x += 28) { context.fillStyle = '#d9e3d4'; context.fillRect(x, 26, 16, 16); context.fillStyle = '#7895a0'; context.fillRect(x + 2, 28, 12, 12); context.fillStyle = '#a9c3c3'; context.fillRect(x + 3, 29, 3, 9); }
  context.fillStyle = '#f0e3c5'; context.fillRect(192, 88, 56, 8); context.fillStyle = '#77534b'; context.fillRect(198, 96, 4, 8); context.fillRect(238, 96, 4, 8);
  context.fillStyle = '#344d4d'; context.fillRect(252, 76, 44, 26); context.fillStyle = '#8e515c'; context.fillRect(254, 78, 40, 2);
  text(context, '毕业快乐', 257, 90, '#f7e9d0'); text(context, '08·04', 262, 99, '#f4c87a');
  for (const [x, y] of [[328, 40], [312, 92], [40, 100], [52, 186]]) tree(context, x, y);
}
function beijing(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#b9a38d'; context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#c6b29c'; for (let y = 80; y < 224; y += 16) { context.fillRect(0, y, 384, 1); for (let x = y % 32; x < 384; x += 32) context.fillRect(x, y, 1, 16); }
  context.fillStyle = '#a8564f'; context.fillRect(0, 20, 384, 48);
  context.fillStyle = '#c47462'; for (let y = 26; y < 64; y += 9) { context.fillRect(0, y, 384, 1); for (let x = (y % 18) * 2; x < 384; x += 32) context.fillRect(x, y, 1, 9); }
  context.fillStyle = '#d5a656'; context.fillRect(0, 12, 384, 8);
  for (let x = 0; x < 384; x += 16) { context.fillStyle = '#edc675'; context.fillRect(x, 8, 12, 4); context.fillStyle = '#ac764b'; context.fillRect(x + 12, 8, 2, 12); }
  context.fillStyle = '#7d4347'; context.fillRect(0, 64, 384, 4);
  house(context, 16, 72, 48, '#918777', '#52565b'); house(context, 320, 72, 48, '#a3947d', '#52565b');
  context.fillStyle = '#885247'; context.fillRect(72, 78, 58, 32); context.fillStyle = '#f4e3bd'; context.fillRect(68, 74, 66, 6);
  text(context, '冰糖葫芦', 82, 95, '#fff0c8');
  for (let x = 82; x <= 116; x += 11) { context.fillStyle = '#77534b'; context.fillRect(x, 98, 1, 11); context.fillStyle = '#d77769'; context.fillRect(x - 2, 96, 5, 5); }
  tree(context, 192, 103, true);
  context.fillStyle = '#77534b'; context.fillRect(280, 84, 3, 26); context.fillStyle = '#bf5c54'; context.fillRect(272, 84, 19, 20); context.fillStyle = '#f4c87a'; context.fillRect(278, 89, 7, 10);
  text(context, '北京 · 红墙', 258, 142, '#77534b', 9);
}
function tianjin(context: CanvasRenderingContext2D): void {
  const sky = context.createLinearGradient(0, 0, 0, 116); sky.addColorStop(0, '#4b537b'); sky.addColorStop(1, '#c78986'); context.fillStyle = sky; context.fillRect(0, 0, 384, 116);
  context.fillStyle = '#637d9c'; context.fillRect(0, 70, 384, 48);
  context.fillStyle = '#8ca6b4'; for (let y = 76; y < 118; y += 11) for (let x = (y % 22); x < 384; x += 52) context.fillRect(x, y, 25, 2);
  house(context, 16, 12, 112, '#cfb697', '#8d6d6a'); house(context, 272, 12, 96, '#c8a998', '#786a75');
  context.strokeStyle = '#d8b678'; context.lineWidth = 2; context.beginPath(); context.arc(192, 44, 34, 0, Math.PI * 2); context.stroke();
  context.strokeStyle = '#bca28b'; context.lineWidth = 1;
  for (let index = 0; index < 12; index += 1) {
    const angle = index / 12 * Math.PI * 2;
    const x = 192 + Math.cos(angle) * 34; const y = 44 + Math.sin(angle) * 34;
    context.beginPath(); context.moveTo(192, 44); context.lineTo(x, y); context.stroke();
    context.fillStyle = index % 3 ? '#f4c87a' : '#ffc1c7'; context.fillRect(Math.floor(x - 2), Math.floor(y - 2), 5, 5);
  }
  context.strokeStyle = '#6b6170'; context.beginPath(); context.moveTo(192, 44); context.lineTo(174, 104); context.moveTo(192, 44); context.lineTo(210, 104); context.stroke();
  context.fillStyle = '#c2a297'; context.fillRect(0, 112, 384, 112);
  context.fillStyle = '#ddbd9c'; for (let y = 120; y < 224; y += 16) context.fillRect(0, y, 384, 1);
  context.fillStyle = '#4f586a'; context.fillRect(0, 104, 384, 4); for (let x = 8; x < 384; x += 24) context.fillRect(x, 104, 3, 18);
  context.fillStyle = '#956954'; context.fillRect(68, 94, 56, 24); context.fillStyle = '#e8c48b'; context.fillRect(64, 90, 64, 6); text(context, '煎饼果子', 78, 110, '#fff0c8');
  context.fillStyle = '#696174'; context.fillRect(166, 78, 44, 5); context.fillRect(170, 83, 3, 12); context.fillRect(203, 83, 3, 12);
  text(context, '天津 · 海河', 258, 145, '#66586a', 9);
}
function qingdao(context: CanvasRenderingContext2D): void {
  context.fillStyle = '#79b9c0'; context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#91c9ca'; context.fillRect(0, 0, 384, 22);
  context.fillStyle = '#c9e1d5'; context.fillRect(42, 12, 58, 4); context.fillRect(54, 8, 30, 4); context.fillRect(270, 24, 48, 3);
  context.fillStyle = '#e6c99f'; context.fillRect(0, 80, 384, 144);
  context.fillStyle = '#d9ba91'; for (let index = 0; index < 42; index += 1) context.fillRect((index * 47) % 384, 86 + (index * 31) % 130, 2, 1);
  context.fillStyle = '#b98869'; context.fillRect(176, 0, 48, 112);
  context.fillStyle = '#d8b386'; for (let y = 4; y < 108; y += 12) { context.fillRect(178, y, 44, 8); context.fillStyle = '#8c6c58'; context.fillRect(181, y + 2, 1, 1); context.fillRect(217, y + 2, 1, 1); context.fillStyle = '#d8b386'; }
  house(context, 32, 76, 64, '#f1ddbd', '#a56559'); house(context, 288, 72, 68, '#e6d9bb', '#b47762');
  context.fillStyle = '#789fa0'; context.fillRect(28, 72, 72, 6); text(context, '海景咖啡', 42, 70, '#526f78');
  context.fillStyle = '#f4c87a'; for (let x = 28; x < 100; x += 12) { context.fillRect(x, 74, 6, 6); }
  context.fillStyle = '#f0e9de'; context.fillRect(270, 86, 56, 22); context.fillStyle = '#c78f99'; context.fillRect(266, 82, 64, 6);
  context.fillStyle = '#e6d2b6'; context.beginPath(); context.moveTo(256, 82); context.lineTo(298, 60); context.lineTo(340, 82); context.fill();
  context.fillStyle = '#c78f99'; context.beginPath(); context.moveTo(275, 82); context.lineTo(298, 60); context.lineTo(320, 82); context.fill();
  context.fillStyle = '#a56f55'; context.fillRect(138, 154, 12, 22); context.fillStyle = '#d56f67'; context.fillRect(136, 150, 16, 8); text(context, '08·04', 130, 182, '#8e515c');
  text(context, '青岛 · 栈桥', 252, 142, '#667f7d', 9);
}
function xian(context: CanvasRenderingContext2D): void {
  const sky = context.createLinearGradient(0, 0, 0, 224); sky.addColorStop(0, '#333b59'); sky.addColorStop(1, '#8c7371'); context.fillStyle = sky; context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#42465c'; for (let level = 0; level < 5; level += 1) { const width = 52 - level * 8; context.fillRect(294 - width / 2, 8 + level * 10, width, 5); context.fillRect(294 - width / 2 + 5, 13 + level * 10, width - 10, 6); }
  context.fillStyle = '#73757a'; context.fillRect(0, 24, 384, 48); context.fillStyle = '#969187';
  for (let y = 28; y < 72; y += 9) { context.fillRect(0, y, 384, 1); for (let x = (y % 18) * 2; x < 384; x += 32) context.fillRect(x, y, 1, 9); }
  context.fillStyle = '#65666d'; for (let x = 0; x < 384; x += 24) context.fillRect(x, 16, 14, 10);
  context.fillStyle = '#a18b78'; context.fillRect(0, 72, 384, 152); context.fillStyle = '#baa08a'; for (let y = 88; y < 224; y += 16) context.fillRect(0, y, 384, 1);
  context.fillStyle = '#815748'; context.fillRect(16, 90, 64, 38); context.fillStyle = '#cc8b66'; context.fillRect(12, 86, 72, 6); text(context, '长安夜市', 28, 110, '#ffe0a5');
  context.fillStyle = '#815748'; context.fillRect(304, 90, 64, 38); context.fillStyle = '#cc8b66'; context.fillRect(300, 86, 72, 6); text(context, '桂花糕', 324, 110, '#ffe0a5');
  for (let x = 148; x < 260; x += 100) { context.fillStyle = '#624e4d'; context.fillRect(x, 72, 4, 38); context.fillStyle = '#b95e54'; context.fillRect(x - 6, 76, 16, 19); context.fillStyle = '#f4c87a'; context.fillRect(x - 2, 80, 8, 10); }
  text(context, '西安 · 古城墙', 250, 150, '#66545a', 9);
}
function station(context: CanvasRenderingContext2D): void {
  const gradient = context.createLinearGradient(0, 0, 0, 224); gradient.addColorStop(0, '#d47f69'); gradient.addColorStop(0.45, '#edc08f'); gradient.addColorStop(1, '#c8a47f'); context.fillStyle = gradient; context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#e9b08a'; context.fillRect(38, 14, 74, 4); context.fillRect(48, 10, 42, 4); context.fillStyle = '#f3c89a'; context.fillRect(264, 22, 66, 3);
  context.fillStyle = '#665b67'; context.fillRect(0, 20, 384, 44); context.fillStyle = '#3f414d'; context.fillRect(0, 48, 384, 4);
  context.fillStyle = '#b5a190'; for (let x = 0; x < 384; x += 20) context.fillRect(x, 52, 12, 4);
  context.fillStyle = '#d4b898'; context.fillRect(0, 64, 384, 160); context.fillStyle = '#ac8f76'; for (let y = 80; y < 224; y += 16) context.fillRect(0, y, 384, 1);
  context.fillStyle = '#c3a384'; for (let x = 0; x < 384; x += 32) context.fillRect(x, 64, 1, 160);
  context.fillStyle = '#f4c87a'; context.fillRect(0, 62, 384, 3); context.fillStyle = '#fff0b8'; for (let x = 8; x < 384; x += 24) context.fillRect(x, 68, 10, 2);
  context.fillStyle = '#384552'; context.fillRect(80, 68, 56, 30); text(context, '0804 次', 91, 82, '#f4c87a'); text(context, '奔向小杨', 91, 92, '#fff7e9');
  context.fillStyle = '#8a6d64'; context.fillRect(286, 84, 64, 7); context.fillStyle = '#b48a70'; context.fillRect(288, 85, 60, 2); context.fillStyle = '#6a5150'; context.fillRect(292, 91, 5, 10); context.fillRect(339, 91, 5, 10);
  context.fillStyle = 'rgba(255,232,171,.13)'; for (let x = 30; x < 384; x += 90) { context.beginPath(); context.moveTo(x, 64); context.lineTo(x + 42, 170); context.lineTo(x + 62, 170); context.lineTo(x + 12, 64); context.fill(); }
}
function starlight(context: CanvasRenderingContext2D): void {
  const gradient = context.createLinearGradient(0, 0, 0, 224); gradient.addColorStop(0, '#202943'); gradient.addColorStop(0.7, '#414c6d'); gradient.addColorStop(1, '#526071'); context.fillStyle = gradient; context.fillRect(0, 0, 384, 224);
  context.fillStyle = '#303a50'; context.beginPath(); context.moveTo(0, 84); context.lineTo(48, 48); context.lineTo(94, 82); context.lineTo(152, 40); context.lineTo(220, 82); context.lineTo(282, 52); context.lineTo(348, 82); context.lineTo(384, 60); context.lineTo(384, 224); context.lineTo(0, 224); context.fill();
  for (let index = 0; index < 28; index += 1) { context.fillStyle = index % 3 ? '#8d8b85' : '#e5b875'; context.fillRect((index * 41) % 384, 66 + (index * 13) % 20, 2, 2); }
  context.fillStyle = '#6f625f'; context.fillRect(0, 80, 384, 144); context.fillStyle = '#897268'; for (let y = 84; y < 224; y += 12) context.fillRect(0, y, 384, 2);
  context.fillStyle = '#5c4f52'; for (let x = 12; x < 384; x += 32) context.fillRect(x, 80, 2, 144);
  context.fillStyle = '#493d4c'; context.fillRect(0, 76, 384, 4); for (let x = 4; x < 384; x += 40) context.fillRect(x, 76, 4, 17);
  context.strokeStyle = '#493d4c'; context.beginPath(); context.moveTo(20, 70); context.quadraticCurveTo(192, 110, 364, 70); context.stroke();
  context.fillStyle = '#8a7061'; context.fillRect(108, 46, 40, 5); context.fillRect(112, 51, 4, 12); context.fillRect(140, 51, 4, 12); context.fillRect(252, 46, 40, 5); context.fillRect(256, 51, 4, 12); context.fillRect(284, 51, 4, 12);
}

export function sceneBackground(scene: SceneId): HTMLCanvasElement {
  const existing = cache.get(scene); if (existing) return existing;
  const canvas = document.createElement('canvas'); canvas.width = 384; canvas.height = 224;
  const context = canvas.getContext('2d')!; context.imageSmoothingEnabled = false;
  if (scene === 'campus') campus(context); else if (scene === 'beijing') beijing(context); else if (scene === 'tianjin') tianjin(context); else if (scene === 'qingdao') qingdao(context); else if (scene === 'xian') xian(context); else if (scene === 'station') station(context); else starlight(context);
  const detail = { campus: [0, 16, 168], beijing: [1, 16, 192], tianjin: [5, 16, 80], qingdao: [1, 16, 192], xian: [3, 16, 32], station: [1, 16, 192], starlight: [4, 16, 192] }[scene];
  tile(context, scene, detail[0], detail[1], detail[2]);
  cache.set(scene, canvas); return canvas;
}
export function backgroundCacheSize(): number { return cache.size; }
