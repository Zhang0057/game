import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';
import QRCode from 'qrcode';

const requestedPort = Number(process.env.PORT || 5173);
const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', String(requestedPort)], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

let printed = false;
vite.stdout.on('data', (chunk) => {
  process.stdout.write(chunk);
  const match = chunk.toString().match(/localhost:(\d+)/);
  if (!match || printed) return;
  printed = true;
  const port = Number(match[1]);
  const address = Object.values(networkInterfaces()).flat().find((item) => item && item.family === 'IPv4' && !item.internal)?.address;
  setTimeout(async () => {
    console.log(`\nMac 本机试玩: http://localhost:${port}`);
    if (address) {
      const url = `http://${address}:${port}`;
      console.log(`iPhone / iPad 同一 Wi-Fi 扫码或打开: ${url}\n`);
      console.log(await QRCode.toString(url, { type: 'terminal', small: true }));
    }
  }, 300);
});
vite.stderr.on('data', (chunk) => process.stderr.write(chunk));

const shutdown = () => {
  vite.kill('SIGTERM');
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
vite.on('exit', (code) => process.exit(code ?? 0));
