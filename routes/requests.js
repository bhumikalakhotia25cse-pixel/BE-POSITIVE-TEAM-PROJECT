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

router.patch('/:id/status', (req, res) => {
  const { status } = req.body || {};
  if (!statuses.includes(status))
    return res.status(400).json({ error: 'Choose Open, Fulfilled or Cancelled.' });

  const requests = readRecords('requests');
  const request = requests.find(item => item.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  if (status === 'open' && !(new Date(request.requiredBy).getTime() > Date.now())) {
    return res.status(409).json({ error: 'Requests past their deadline cannot be reopened.' });
  }

  request.status = status;
  saveRecords('requests', requests);
  res.json({ request });
});

router.post('/:id/volunteers', (req, res) => {
  const requests = readRecords('requests');
  const request = requests.find(item => item.id === req.params.id);
  if (!request) return res.status(404).json({ error: 'Request not found.' });
  if (
    (request.status && request.status !== 'open') ||
    !(new Date(request.requiredBy).getTime() > Date.now())
  ) {
    return res.status(409).json({ error: 'This request is no longer current.' });
  }

  const donorId = req.body?.donorId;
  if (!readRecords('donors').some(donor => donor.id === donorId)) {
    return res.status(400).json({ error: 'Sign in with a registered donor first.' });
  }

  request.volunteers ||= [];
  // A repeated click should only register the donor once.
  if (!request.volunteers.includes(donorId)) {
    request.volunteers.push(donorId);
    saveRecords('requests', requests);
  }
  res.json({ request });
});

module.exports = router;
