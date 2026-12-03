const fs = require('node:fs');
const path = require('node:path');

const directory = process.env.BE_POSITIVE_DATA_DIR || path.join(__dirname, '..', 'data');
fs.mkdirSync(directory, { recursive: true });

// Initialize missing files only. Existing records are read in place.
for (const name of ['donors', 'requests']) {
  const file = path.join(directory, `${name}.json`);
  if (!fs.existsSync(file)) fs.writeFileSync(file, '[]\n');
}

function readRecords(name) {
  const file = path.join(directory, `${name}.json`);
  const records = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(records)) throw new Error('Invalid saved data');
  return records;
}

function saveRecords(name, records) {
  const file = path.join(directory, `${name}.json`);
  // Synchronous reads and writes keep each read/modify/write in a single server turn.
  // Replace the old file only after the full JSON has been written.
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(records, null, 2) + '\n');
  fs.renameSync(`${file}.tmp`, file);
}

module.exports = { readRecords, saveRecords };
