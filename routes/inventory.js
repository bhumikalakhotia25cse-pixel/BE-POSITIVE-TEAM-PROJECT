const mongoCrud = require('../lib/mongo-crud');
const { mongoCollection } = require('../lib/mongo');
const { bloodGroups } = require('../lib/validation');

let indexReady = false;

async function inventoryCollection() {
  const inventory = await mongoCollection('inventory');
  // The hospital has one stock total for each blood group.
  if (!indexReady) {
    await inventory.createIndex({ bloodGroup: 1 }, { unique: true });
    indexReady = true;
  }
  return inventory;
}

module.exports = mongoCrud({
  collection: inventoryCollection,
  sort: { bloodGroup: 1 },
  duplicateMessage: 'This blood group already has an inventory entry. Edit the existing entry.',
  fields: {
    bloodGroup: value => (bloodGroups.includes(value) ? value : undefined),
    units: value => (Number.isSafeInteger(value) && value >= 0 ? value : undefined)
  }
});
