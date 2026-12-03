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

function saveDonor(req, res) {
  const { name, contact, bloodGroup, location, lastDonation } = req.body || {};
  if (
    !validString(name, 2, 100) ||
    !validString(contact, 5, 150) ||
    !validString(location, 2, 150) ||
    !bloodGroups.includes(bloodGroup)
  ) {
    return res
      .status(400)
      .json({ error: 'Please complete all required donor fields with valid values.' });
  }

  const trimmedContact = contact.trim();
  if (!/^(?:[^\s@]+@[^\s@]+\.[^\s@]+|[+\d()\s-]{8,})$/.test(trimmedContact)) {
    return res.status(400).json({ error: 'Contact must be a valid email or phone number.' });
  }
  if (!trimmedContact.includes('@') && !/^\d{8,15}$/.test(contactKey(trimmedContact))) {
    return res.status(400).json({ error: 'Phone number must contain 8–15 digits.' });
  }
  if (lastDonation) {
    const date = new Date(`${lastDonation}T00:00:00`);
    if (
      typeof lastDonation !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(lastDonation) ||
      Number.isNaN(date.getTime()) ||
      date.getDate() !== Number(lastDonation.slice(8, 10)) ||
      date > new Date()
    ) {
      return res
        .status(400)
        .json({ error: 'Last donation must be a valid date in the past or today.' });
    }
  }

  const donors = readRecords('donors');
  const existing = donors.find(donor => donor.id === req.params.id);
  if (req.params.id && !existing) return res.status(404).json({ error: 'Donor not found.' });
  if (
    donors.some(
      donor => donor.id !== existing?.id && contactKey(donor.contact) === contactKey(trimmedContact)
    )
  ) {
    return res.status(409).json({ error: 'This contact is already registered. Please sign in.' });
  }

  const fields = {
    name: name.trim(),
    contact: trimmedContact,
    bloodGroup,
    location: location.trim(),
    lastDonation: lastDonation || null
  };
  if (existing) {
    Object.assign(existing, fields);
    saveRecords('donors', donors);
    return res.json({ message: 'Profile updated.', donor: existing });
  }

  // Older profiles have unknown availability until the donor sets it.
  const donor = {
    id: randomUUID(),
    ...fields,
    available: false,
    createdAt: new Date().toISOString()
  };
  donors.push(donor);
  saveRecords('donors', donors);
  res.status(201).json({ message: 'You’re on the donor list! Your form has been saved.', donor });
}

router.post('/', saveDonor);
router.patch('/:id', saveDonor);

router.patch('/:id/availability', (req, res) => {
  const { available } = req.body || {};
  if (typeof available !== 'boolean')
    return res.status(400).json({ error: 'Availability must be true or false.' });

  const donors = readRecords('donors');
  const donor = donors.find(item => item.id === req.params.id);
  if (!donor) return res.status(404).json({ error: 'Donor not found.' });

  donor.available = available;
  saveRecords('donors', donors);
  res.json({ donor });
});

module.exports = router;
