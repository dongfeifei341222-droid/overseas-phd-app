// Insert new entries into projects.js
const fs = require('fs');
const filePath = 'C:/Users/win/WorkBuddy/2026-08-19-20-19-15/overseas-phd-app/js/projects.js';
const newEntriesPath = 'C:/Users/win/WorkBuddy/2026-08-19-20-19-15/overseas-phd-app/new_entries.txt';

let content = fs.readFileSync(filePath, 'utf8');
let newEntries = fs.readFileSync(newEntriesPath, 'utf8');

// The array ends with ]; followed by \n\n// 领域分类
// We need to insert new entries before the ];
const marker = '];\n\n// 领域分类';
const idx = content.indexOf(marker);
if (idx === -1) {
  console.error('Marker not found!');
  process.exit(1);
}

// Insert new entries before ];
const newContent = content.slice(0, idx) + newEntries + '];\n\n// 领域分类' + content.slice(idx + marker.length);
fs.writeFileSync(filePath, newContent, 'utf8');
console.log('Successfully inserted new entries into projects.js');

// Verify
const verifyContent = fs.readFileSync(filePath, 'utf8');
const idCount = (verifyContent.match(/id:/g) || []).length;
console.log(`Total id: fields in file: ${idCount}`);
