const express = require('express');
const { validString } = require('../lib/validation');

const router = express.Router();

async function readLocationData(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw new Error(`Location provider returned ${response.status}`);
  return response.json();
}

async function findCities(name) {
  const url = new URL(
    '/v1/search',
    process.env.GEOCODING_BASE_URL || 'https://geocoding-api.open-meteo.com'
  );
  url.search = new URLSearchParams({ name, countryCode: 'IN', count: '8', language: 'en' });
  const { results = [] } = await readLocationData(url);
  return results.map(place => ({
    city: place.name,
    state: place.admin1 || '',
    postalCodes: place.postcodes || []
  }));
}

async function findByPin(pin) {
  // The city provider does not cover common Indian PIN codes such as 110001.
  const url = new URL(
    `/pincode/${pin}`,
    process.env.POSTAL_API_BASE_URL || 'https://api.postalpincode.in'
  );
  const [result] = await readLocationData(url);
  const offices = result?.PostOffice || [];
  return offices.map(office => ({
    city: office.Block && office.Block !== 'NA' ? office.Block : office.District,
    state: office.State,
    postalCodes: [pin]
  }));
}

router.get('/', async (req, res) => {
  if (!validString(req.query.q, 2, 80))
    return res.status(400).json({ error: 'Enter a city or PIN code.' });
  const query = req.query.q.trim();
  try {
    const matches = /^\d{6}$/.test(query) ? await findByPin(query) : await findCities(query);
    // Several provider records can describe the same city. Show one option per city and state.
    const locations = new Map();
    for (const place of matches) {
      if (!place.city) continue;
      const id = `${place.city},${place.state}`.toLowerCase();
      const previous = locations.get(id);
      const postalCodes = [...new Set([...(previous?.postalCodes || []), ...place.postalCodes])];
      locations.set(id, { ...place, id, postalCodes });
    }
    res.json([...locations.values()]);
  } catch {
    res
      .status(502)
      .json({ error: 'Location search is temporarily unavailable. Try again shortly.' });
  }
});

module.exports = router;
