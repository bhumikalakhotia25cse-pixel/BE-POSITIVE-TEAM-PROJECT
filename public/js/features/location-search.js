import { api } from '../shared.js';

export function setupLocationSearch(onSelect) {
  const form = document.querySelector('#location-search-form');
  const input = form.elements.q;
  const button = form.querySelector('button');
  const select = document.querySelector('#donor-location-filter');
  const notice = document.querySelector('#location-search-message');
  let locations = [];

  select.addEventListener('change', () => {
    const location = locations.find(item => String(item.id) === select.value);
    onSelect(location || null);
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const query = input.value.trim();
    if (query.length < 2) {
      notice.textContent = 'Enter a city or PIN code.';
      return;
    }

    select.replaceChildren(new Option('All locations', ''));
    select.disabled = true;
    input.disabled = true;
    button.disabled = true;
    locations = [];
    onSelect(null);
    notice.textContent = 'Looking up locations…';

    try {
      locations = await api(`locations?q=${encodeURIComponent(query)}`);
      for (const place of locations) {
        const label = [place.city, place.state].filter(Boolean).join(', ');
        select.add(new Option(label, place.id));
      }
      select.disabled = locations.length === 0;
      notice.textContent = locations.length
        ? 'Choose a location to filter donors.'
        : 'No locations found. Try a nearby city.';
      if (locations.length === 1) {
        select.value = String(locations[0].id);
        onSelect(locations[0]);
        notice.textContent = 'Showing donors for the selected location.';
      }
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      input.disabled = false;
      button.disabled = false;
    }
  });
}

export function donorMatchesLocation(donor, place) {
  // Existing donor profiles store free-text city/area values.
  const normalize = value =>
    value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  const aliases = {
    gurgaon: 'gurugram',
    gurugram: 'gurgaon',
    bangalore: 'bengaluru',
    bengaluru: 'bangalore',
    'new delhi': 'delhi'
  };
  const city = normalize(place.city);
  const candidates = [city, aliases[city], ...place.postalCodes].filter(Boolean);
  const location = ` ${normalize(donor.location)} `;
  return candidates.some(value => location.includes(` ${normalize(value)} `));
}
