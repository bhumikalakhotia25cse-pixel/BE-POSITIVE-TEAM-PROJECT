const express = require('express');
const { randomUUID } = require('node:crypto');
const { readRecords, saveRecords } = require('../lib/json-store');
const { bloodGroups, validString } = require('../lib/validation');

const router = express.Router();

function contactKey(value) {
  const contact = String(value || '')
    .trim()
    .toLowerCase();
  return contact.includes('@') ? contact : contact.replace(/\D/g, '');
}

router.get('/', (req, res) => {
  const donors = readRecords('donors');
  const matches =
    req.query.available === 'true' ? donors.filter(donor => donor.available === true) : donors;
  res.json(matches);
});


module.exports = router;
