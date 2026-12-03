const express = require('express');
const http = require('node:http');
const path = require('node:path');
const donors = require('./routes/donors');
const requests = require('./routes/requests');
const inventory = require('./routes/inventory');
const camps = require('./routes/camps');
const locations = require('./routes/locations');
const { closeMongo } = require('./lib/mongo');

const app = express();
const port = Number(process.env.PORT || 3000);

app.disable('x-powered-by');
// Read fresh API data each time because donor availability and requests can change.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.use('/api', express.json({ limit: '1mb' }));
app.get('/api/health', (req, res) =>
  res.json({ status: 'ok', message: 'BE POSITIVE API is running' })
);
app.use('/api/donors', donors);
app.use('/api/requests', requests);
app.use('/api/inventory', inventory);
app.use('/api/camps', camps);
app.use('/api/locations', locations);

// Only browser files are public. Express serves public/index.html at the root.
app.use(express.static(path.join(__dirname, 'public')));
app.use((req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.status === 404) return res.status(404).json({ error: 'Not found.' });
  if (error.status === 400) return res.status(400).json({ error: 'Invalid request or JSON.' });
  if (error.status === 413) return res.status(413).json({ error: 'Request too large.' });
  console.error(error);
  res.status(500).json({ error: 'Unable to process the request or read saved data.' });
});

const server = http.createServer(app);
server.on('close', () => closeMongo().catch(console.error));

// Tests import the server and choose an available port of their own.
if (require.main === module) {
  server.listen(port, '127.0.0.1', () => {
    console.log(`BE POSITIVE running at http://localhost:${server.address().port}`);
  });
}

module.exports = server;
