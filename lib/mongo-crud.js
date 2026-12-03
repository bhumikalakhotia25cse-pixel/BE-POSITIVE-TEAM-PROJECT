const express = require('express');
const { ObjectId } = require('mongodb');

function mongoCrud({ collection, fields, filter = () => ({}), sort, duplicateMessage }) {
  const router = express.Router();

  // Accept only the editable fields declared by the inventory or camp route.
  function parseFields(body = {}, partial = false) {
    const record = {};
    for (const [name, parse] of Object.entries(fields)) {
      if (partial && !Object.hasOwn(body, name)) continue;
      const value = parse(body[name]);
      if (value === undefined) return { error: `Enter a valid ${name}.` };
      record[name] = value;
    }
    if (!Object.keys(record).length) return { error: 'Provide at least one field to update.' };
    return { record };
  }

  router.param('id', (req, res, next, id) => {
    if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid record ID.' });
    req.recordId = new ObjectId(id);
    next();
  });

  router.get('/', async (req, res) => {
    const records = await (await collection()).find(filter(req.query)).sort(sort).toArray();
    res.json(records);
  });

  router.use((error, req, res, next) => {
    if (error.code === 11000 && duplicateMessage)
      return res.status(409).json({ error: duplicateMessage });
    if (error.name === 'MongoServerSelectionError' || error.name === 'MongoNetworkError') {
      return res
        .status(503)
        .json({ error: 'MongoDB is unavailable. Check the connection and try again.' });
    }
    next(error);
  });

  return router;
}

module.exports = mongoCrud;
