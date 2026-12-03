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
function renderProfile() {
  if (!$('#profile-name')) return;

  const donor = activeDonor;
  if ($('#donor-available')) setupDonorAvailability(donor);

  text('#profile-name', donor?.name || 'No donor selected');

  text('#profile-blood-group', donor?.bloodGroup || '—');

  text('#profile-badge', donor ? '✓ Registered Donor' : 'Registration required');

  text(
    '#profile-contact-location',
    donor ? `${donor.contact} • ${donor.location}` : 'Register or sign in to view your profile.'
  );

  text(
    '#profile-message',
    loadingError ||
      (donor
        ? `Registered ${formatDate(donor.createdAt)}.`
        : 'Please register as a donor or sign in first.')
  );

  text(
    '#donation-history',
    donor?.lastDonation
      ? `Last donation reported: ${donor.lastDonation}. No verified donation records yet.`
      : 'No verified donation records yet.'
  );

  text('#regular-donor-badge', donor ? '✓ Registered Donor' : 'Registration required');

  const edit = $('#edit-profile-link');

  if (edit) {
    edit.href = donor ? 'become-donor.html?edit=1' : 'become-donor.html';
  }

  ['emergency-alerts', 'location-sharing', 'public-profile'].forEach(name => {
    const input = $(`#pref-${name}`);

    if (!input) return;

    input.disabled = !donor;

    const key = `bePositive:${donor?.id}:${name}`;

    input.checked = stored(key) === 'true';

    input.addEventListener('change', () => {
      const saved = store(key, String(input.checked));

      if (!saved) {
        input.checked = !input.checked;
      }

      text(
        '#profile-message',
        saved
          ? 'Preference saved on this browser. SMS and hospital sharing are not connected in this demo.'
          : 'Browser storage is unavailable; preference was not saved.'
      );
    });
  });
}

// Update dashboard statistics
