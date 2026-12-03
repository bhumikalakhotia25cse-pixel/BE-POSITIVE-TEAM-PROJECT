const express = require('express');
const { randomUUID } = require('node:crypto');
const { readRecords, saveRecords } = require('../lib/json-store');
const { bloodGroups, validString } = require('../lib/validation');

const router = express.Router();
const statuses = ['open', 'fulfilled', 'cancelled'];

router.get('/', (req, res) => res.json(readRecords('requests')));

router.post('/', (req, res) => {
  const { patient, hospital, bloodGroup, requiredBy } = req.body || {};
  const units = Number(req.body?.units);
  if (
    !validString(patient, 2, 100) ||
    !validString(hospital, 2, 200) ||
    !bloodGroups.includes(bloodGroup) ||
    !Number.isInteger(units) ||
    units < 1 ||
    units > 100 ||
    !validString(requiredBy, 10, 40)
  ) {
    return res
      .status(400)
      .json({ error: 'Please complete all emergency request fields correctly.' });
  }

  const deadline = new Date(requiredBy);
  if (!(deadline.getTime() > Date.now())) {
    return res.status(400).json({ error: 'Required-by time must be in the future.' });
  }

  const request = {
    id: randomUUID(),
    patient: patient.trim(),
    hospital: hospital.trim(),
    bloodGroup,
    units,
    requiredBy: deadline.toISOString(),
    status: 'open',
    createdAt: new Date().toISOString()
  };
  const requests = readRecords('requests');
  requests.push(request);
  saveRecords('requests', requests);
  res.status(201).json({
    message:
      'Request saved and visible in the community feed. No SMS or hospital notification was sent.',
    request
  });
});


module.exports = router;
