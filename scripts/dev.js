import { spawn } from 'node:child_process';

const children = [];

const api = spawn(process.execPath, ['server.js'], { stdio: 'inherit' });
children.push(api);

const viteCommand = process.platform === 'win32'
  ? '.\\node_modules\\.bin\\vite.cmd'
  : './node_modules/.bin/vite';
const vite = spawn(viteCommand, ['--host', '127.0.0.1'], { stdio: 'inherit', shell: process.platform === 'win32' });
children.push(vite);

const stop = () => {
  children.forEach((child) => child.kill());
  process.exit();
};

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
