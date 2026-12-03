const mongoCrud = require('../lib/mongo-crud');
const { mongoCollection } = require('../lib/mongo');
const { validString } = require('../lib/validation');

function campDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value))
    return;
  const date = new Date(value);
  // The round trip rules out dates that JavaScript silently rolls into the next month.
  if (!Number.isNaN(date.getTime()) && date.toISOString() === value) return date;
}

module.exports = mongoCrud({
  collection: () => mongoCollection('camps'),
  sort: { startsAt: 1 },
  filter: query => (query.upcoming === 'true' ? { startsAt: { $gte: new Date() } } : {}),
  fields: {
    name: value => (validString(value, 2, 100) ? value.trim() : undefined),
    venue: value => (validString(value, 2, 200) ? value.trim() : undefined),
    startsAt: campDate
  }
});
