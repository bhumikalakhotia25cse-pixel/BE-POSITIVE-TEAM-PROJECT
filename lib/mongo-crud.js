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

  router.post('/', async (req, res) => {
    const { record, error } = parseFields(req.body);
    if (error) return res.status(400).json({ error });
    record.updatedAt = new Date();
    const { insertedId } = await (await collection()).insertOne(record);
    res.status(201).json({ ...record, _id: insertedId });
  });

  router.patch('/:id', async (req, res) => {
    const { record, error } = parseFields(req.body, true);
    if (error) return res.status(400).json({ error });
    const updated = await (
      await collection()
    ).findOneAndUpdate(
      { _id: req.recordId },
      { $set: { ...record, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    if (!updated) return res.status(404).json({ error: 'Record not found.' });
    res.json(updated);
  });

  router.delete('/:id', async (req, res) => {
    const { deletedCount } = await (await collection()).deleteOne({ _id: req.recordId });
    if (!deletedCount) return res.status(404).json({ error: 'Record not found.' });
    res.status(204).end();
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
