// 안드로이드 앱에 올릴 업데이트 파일을 만든다: node tools/make-update.js [저장할 경로]
// 먼저 version.json 의 version 과 name 을 올려야 앱이 새 버전으로 받아들인다.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const { version, name } = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));

// 폰트는 바뀔 일이 드물고 커서 뺀다. 빠진 파일은 앱이 설치본의 것을 쓴다
const list = ['index.html', 'ai/faust.js', 'ai/reaction.js'];
for (const dir of ['css', 'js', 'img']) {
  for (const file of fs.readdirSync(path.join(root, dir)).sort()) list.push(`${dir}/${file}`);
}
const files = {};
for (const file of list) {
  const data = fs.readFileSync(path.join(root, file));
  files[file] = /\.(html|css|js)$/.test(file) ? data.toString('utf8') : { base64: data.toString('base64') };
}
const out = process.argv[2] || path.join(root, `update-${name}.json`);
fs.writeFileSync(out, JSON.stringify({ format: 'faust-lab-update', version, name, files }));
console.log(`${out} 저장 (버전 ${name}, 파일 ${list.length}개)`);
