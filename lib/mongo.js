const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const databaseName = process.env.MONGODB_DB || 'be_positive';
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 2500 });

async function mongoCollection(name) {
  // Connect when a MongoDB feature is used. The JSON routes can run independently.
  await client.connect();
  return client.db(databaseName).collection(name);
}

module.exports = { mongoCollection, closeMongo: () => client.close() };
