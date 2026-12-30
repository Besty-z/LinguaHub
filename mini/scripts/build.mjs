import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const production = process.argv.includes('--production');
const base = (process.env.MINI_API_BASE || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const localProjectPath = join(root, 'project.local.config.json');
const localAppId = existsSync(localProjectPath) ? JSON.parse(readFileSync(localProjectPath, 'utf8')).appid : undefined;
const appid = process.env.MINI_APP_ID || localAppId || 'touristappid';
const parsed = new URL(base);
if (parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') {
  throw new Error('MINI_API_BASE 必须是无凭证、查询和路径的 API 源地址');
}
if (production && (parsed.protocol !== 'https:' || /^(localhost|127\.|\[::1\])/.test(parsed.hostname) || !/^wx[a-f\d]{16}$/i.test(appid))) {
  throw new Error('正式构建必须设置 HTTPS MINI_API_BASE 和真实 MINI_APP_ID');
}
const tsc = resolve(root, 'node_modules/typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', root], { stdio: 'inherit' });
function copy(dir) {
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory()) copy(path);
    else if (/\.(json|wxml|wxss|jpe?g|png|svg)$/i.test(item.name)) {
      const dest = join(root, 'dist', relative(join(root, 'src'), path));
      mkdirSync(resolve(dest, '..'), { recursive: true });
      copyFileSync(path, dest);
    }
  }
}
copy(join(root, 'src'));
// Generated config is the only mode switch; production artifacts contain no demo password.
writeFileSync(join(root, 'dist/config.js'), `"use strict";exports.config=${JSON.stringify({ apiBase: base, development: !production })};\n`);
if (production) writeFileSync(join(root, 'dist/demo.js'), '"use strict";exports.demoAccounts=[];\n');
const project = JSON.parse(readFileSync(join(root, 'project.config.json'), 'utf8'));
project.appid = appid;
project.miniprogramRoot = './';
// Local simulator may call the developer's localhost API; production artifacts
// must keep WeChat's legal-domain validation enabled.
project.setting.urlCheck = production;
writeFileSync(join(root, 'dist/project.config.json'), JSON.stringify(project, null, 2));
// The developer tool's ignored project.private.config.json overrides the
// tracked project config. Keep its local simulator setting in sync too.
const privateProjectPath = join(root, 'project.private.config.json');
if (existsSync(privateProjectPath)) {
  const privateProject = JSON.parse(readFileSync(privateProjectPath, 'utf8'));
  privateProject.setting ??= {};
  privateProject.setting.urlCheck = production;
  writeFileSync(join(root, 'dist/project.private.config.json'), JSON.stringify(privateProject, null, 2));
}
const app = JSON.parse(readFileSync(join(root, 'dist/app.json'), 'utf8'));
for (const page of app.pages) {
  for (const ext of ['js', 'json', 'wxml']) {
    if (!existsSync(join(root, 'dist', `${page}.${ext}`))) throw new Error(`页面产物缺失：${page}.${ext}`);
  }
}
console.log(`小程序${production ? '正式' : '开发'}构建完成，共 ${app.pages.length} 页。微信开发者工具导入 mini/dist（已生成正确 AppID 配置）。`);
