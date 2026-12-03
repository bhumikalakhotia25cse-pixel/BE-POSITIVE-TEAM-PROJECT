const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

test('JSON-backed registration, availability, requests and volunteering', async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'be-positive-test-'));
  process.env.BE_POSITIVE_DATA_DIR = directory;
  const server = require('../server');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function call(route, method = 'GET', body) {
    const response = await fetch(base + route, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    const fields = {
      name: 'Test Donor',
      contact: 'test@example.com',
      bloodGroup: 'O+',
      location: 'Delhi',
      lastDonation: ''
    };
    assert.equal(
      (await call('/api/donors', 'POST', { ...fields, contact: '--------' })).status,
      400
    );
    assert.equal(
      (await call('/api/donors', 'POST', { ...fields, lastDonation: '2999-01-01' })).status,
      400
    );
    const registered = await call('/api/donors', 'POST', fields);
    assert.equal(registered.status, 201);
    const id = registered.body.donor.id;
    assert.deepEqual((await call('/api/donors?available=true')).body, []);
    assert.equal(
      (await call(`/api/donors/${id}/availability`, 'PATCH', { available: 'true' })).status,
      400
    );
    assert.equal(
      (await call(`/api/donors/${id}/availability`, 'PATCH', { available: true })).body.donor
        .available,
      true
    );
    assert.equal(
      (await call('/api/donors', 'POST', { ...fields, contact: 'TEST@example.com' })).status,
      409
    );
    assert.equal(
      (await call(`/api/donors/${id}`, 'PATCH', { ...fields, name: 'Updated Donor' })).status,
      200
    );
    const donors = (await call('/api/donors')).body;
    assert.equal(donors.length, 1);
    assert.equal(donors[0].name, 'Updated Donor');
    assert.equal((await call('/api/donors?available=true')).body[0].id, id);
    const request = {
      patient: 'Patient',
      hospital: 'Test Hospital',
      units: 2,
      bloodGroup: 'O+',
      requiredBy: new Date(Date.now() + 86400000).toISOString()
    };
    assert.equal((await call('/api/requests', 'POST', { ...request, units: 1.5 })).status, 400);
    assert.equal(
      (await call('/api/requests', 'POST', { ...request, requiredBy: '2020-01-01' })).status,
      400
    );
    const submitted = await call('/api/requests', 'POST', request);
    assert.equal(submitted.status, 201);
    assert.equal(submitted.body.request.status, 'open');
    const records = (await call('/api/requests')).body;
    const route = `/api/requests/${records[0].id}/volunteers`;
    assert.equal((await call(route, 'POST', { donorId: 'missing' })).status, 400);
    assert.equal((await call(route, 'POST', { donorId: id })).status, 200);
    assert.equal((await call(route, 'POST', { donorId: id })).body.request.volunteers.length, 1);
    const statusRoute = `/api/requests/${submitted.body.request.id}/status`;
    assert.equal((await call(statusRoute, 'PATCH', { status: 'invalid' })).status, 400);
    assert.equal(
      (await call(statusRoute, 'PATCH', { status: 'fulfilled' })).body.request.status,
      'fulfilled'
    );
    assert.equal((await call(route, 'POST', { donorId: id })).status, 409);
    assert.equal((await call('/data/donors.json')).status, 404);
    assert.equal((await call('/server.js')).status, 404);
    for (const asset of [
      '/',
      '/profile.html',
      '/camps.html',
      '/css/style.css',
      '/js/app.js',
      '/js/features/forms.js'
    ]) {
      assert.equal((await fetch(base + asset)).status, 200, asset);
    }
    assert.equal(
      JSON.parse(fs.readFileSync(path.join(directory, 'donors.json')))[0].available,
      true
    );
    assert.equal(
      JSON.parse(fs.readFileSync(path.join(directory, 'requests.json')))[0].status,
      'fulfilled'
    );
  } finally {
    await new Promise(resolve => server.close(resolve));
    // Remove only files created in the unique temporary test directory.
    for (const name of ['donors.json', 'requests.json']) fs.unlinkSync(path.join(directory, name));
    fs.rmdirSync(directory);
    delete process.env.BE_POSITIVE_DATA_DIR;
  }
});

test('location search returns city and PIN data and handles provider errors', async () => {
  const upstream = http.createServer((req, res) => {
    if (req.url === '/pincode/110001') {
      res.end(JSON.stringify([{ PostOffice: [{ Block: 'New Delhi', State: 'Delhi' }] }]));
    } else if (req.url.startsWith('/v1/search?name=Delhi&countryCode=IN')) {
      res.end(
        JSON.stringify({
          results: [
            { name: 'Delhi', admin1: 'Delhi' },
            { name: 'Delhi', admin1: 'Delhi' }
          ]
        })
      );
    } else {
      res.writeHead(503).end();
    }
  });
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
  const upstreamUrl = `http://127.0.0.1:${upstream.address().port}`;
  process.env.GEOCODING_BASE_URL = upstreamUrl;
  process.env.POSTAL_API_BASE_URL = upstreamUrl;
  const server = require('../server');
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const lookup = query =>
    fetch(`http://127.0.0.1:${server.address().port}/api/locations?q=${query}`);

  try {
    const cities = await (await lookup('Delhi')).json();
    assert.deepEqual(cities, [
      { id: 'delhi,delhi', city: 'Delhi', state: 'Delhi', postalCodes: [] }
    ]);
    const postal = await (await lookup('110001')).json();
    assert.equal(postal[0].city, 'New Delhi');
    assert.deepEqual(postal[0].postalCodes, ['110001']);
    assert.equal((await lookup('x')).status, 400);
    assert.equal((await lookup('Unavailable')).status, 502);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await new Promise(resolve => upstream.close(resolve));
    delete process.env.GEOCODING_BASE_URL;
    delete process.env.POSTAL_API_BASE_URL;
  }
});

// Load the real browser modules with only the globals those tests need.
function mockBrowserGlobals(t, globals) {
  for (const [name, value] of Object.entries(globals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
}

test('shared script starts safely without page-specific elements', async t => {
  mockBrowserGlobals(t, {
    document: { querySelector: () => null, querySelectorAll: () => [] },
    location: { pathname: '/', search: '' },
    localStorage: { getItem: () => null }
  });
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => [] }));
  const errorLog = t.mock.method(console, 'error', () => {});
  require('../public/js/app.js');
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(
    errorLog.mock.calls.map(call => call.arguments),
    []
  );
});

test('emergency deadline has a complete local default and clear validation feedback', t => {
  const handlers = {};
  const note = {};
  const deadline = {
    value: '',
    validity: { badInput: false, rangeUnderflow: false },
    setAttribute() {},
    after(hint) {
      this.hint = hint;
    },
    addEventListener(name, handler) {
      handlers[name] = handler;
    },
    setCustomValidity() {}
  };
  const form = { querySelector: () => note };
  const instant = new Date('2026-10-30T23:30:00+05:30').getTime();
  class TestDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [instant]));
    }
    static now() {
      return instant;
    }
  }
  mockBrowserGlobals(t, {
    document: {
      querySelector: selector =>
        selector === '#emergency-form [name="requiredBy"]'
          ? deadline
          : selector === '#emergency-form'
            ? form
            : null,
      createElement: () => ({})
    },
    Date: TestDate
  });
  const { setupDates } = require('../public/js/features/forms.js');
  setupDates();
  assert.match(deadline.value, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert.equal(new Date(deadline.value).getTime(), instant + 3600000);
  assert.match(deadline.hint.textContent, /both a date and a time/);
  handlers.invalid();
  assert.match(note.textContent, /Complete both/);
  deadline.validity.rangeUnderflow = true;
  handlers.invalid();
  assert.match(note.textContent, /later than the current/);
  handlers.input();
  assert.equal(note.textContent, '');
});
