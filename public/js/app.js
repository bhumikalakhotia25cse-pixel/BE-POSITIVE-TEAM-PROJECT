import {
  $,
  activeKey,
  api,
  formatDate,
  groups,
  make,
  stored,
  store,
  text,
  validContact
} from './shared.js';
import { setupDonorAvailability } from './features/donor-availability.js';
import { setupDates, setupForms } from './features/forms.js';
import { donorMatchesLocation, setupLocationSearch } from './features/location-search.js';
import { setupRecordLists } from './features/record-manager.js';
import { filterTrackedRequests, renderRequests } from './features/request-tracker.js';

// These records are shared by the search, profile and dashboard on the current page.
let donors = [];
let requests = [];
let activeDonor = null;
let selectedLocation = null;
let loadingError = '';

// Search registered blood donors
function renderSearch() {
  if (!$('#blood-search-form')) return;

  const group = $('#blood-search-form [name="bloodGroup"]:checked')?.value;
  const availableOnly = $('#find-available-donors')?.checked;

  const matches = donors.filter(
    donor =>
      donor.bloodGroup === group &&
      donor.id !== activeDonor?.id &&
      (!availableOnly || donor.available === true) &&
      (!selectedLocation || donorMatchesLocation(donor, selectedLocation))
  );

  text(
    '#find-blood-count',
    loadingError
      ? 'Search unavailable'
      : `${matches.length} matching registered donor${matches.length === 1 ? '' : 's'}`
  );

  const container = $('#find-blood-results-list');

  if (!container) return;

  container.setAttribute('aria-live', 'polite');
  container.replaceChildren();

  if (loadingError || !matches.length) {
    container.append(
      make(
        'p',
        'meta',
        loadingError || `No other registered donors match ${group} and the selected filters.`
      )
    );

    return;
  }

  container.append(
    make(
      'p',
      'meta',
      'Donors report their own availability. Contact them to confirm; the hospital must confirm eligibility and compatibility.'
    )
  );

  matches.forEach(donor => {
    const card = make('article', 'result');
    const head = make('div', 'result-head');
    const details = make('div');

    details.append(make('h3', '', donor.name), make('p', 'meta', donor.location));

    head.append(details, make('span', 'tag', donor.bloodGroup));

    const foot = make('div', 'result-foot');

    let availability = 'Availability unconfirmed';
    if (donor.available === true) availability = 'Available';
    if (donor.available === false) availability = 'Unavailable';
    foot.append(make('span', 'meta', availability));

    if (validContact(donor.contact)) {
      const contact = make('a', 'accent', 'Contact donor →');

      contact.href = donor.contact.includes('@')
        ? `mailto:${encodeURIComponent(donor.contact)}`
        : `tel:${donor.contact.replace(/[^+\d]/g, '')}`;

      foot.append(contact);
    }

    card.append(head, foot);
    container.append(card);
  });
}

// Render donor profile
