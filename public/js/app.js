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
function render() {
  const open = filterTrackedRequests(requests, 'open');
  const unavailable = loadingError ? '—' : null;

  text('#total-donors', unavailable ?? donors.length);
  text('#hospital-total-donors', unavailable ?? donors.length);

  text('#open-requests', unavailable ?? open.length);
  text('#hospital-pending-count', unavailable ?? open.length);

  const needed = new Set(open.map(item => item.bloodGroup)).size;

  text('#blood-groups-needed', unavailable ?? needed);
  text('#hospital-critical-groups', unavailable ?? needed);

  text(
    '#requests-today',
    unavailable ??
      requests.filter(item => new Date(item.createdAt).toDateString() === new Date().toDateString())
        .length
  );

  text(
    '#find-blood-network-count',
    loadingError ||
      `${donors.length} registered donor${donors.length === 1 ? '' : 's'} in this demo network.`
  );

  text(
    '#dashboard-greeting',
    activeDonor ? `Hey, ${activeDonor.name}. 👋` : 'Welcome to BE POSITIVE 👋'
  );

  const requestView = { activeDonor, loadingError };
  renderRequests('#dashboard-requests', open, requestView);
  const statusFilter = $('#request-status-filter');
  if (statusFilter) {
    const id = new URLSearchParams(location.search).get('id');
    renderRequests('#all-requests-list', filterTrackedRequests(requests, statusFilter.value, id), {
      ...requestView,
      mode: 'track'
    });
  }
  const hospitalFilter = $('#hospital-request-status-filter');
  if (hospitalFilter) {
    renderRequests('#hospital-requests', filterTrackedRequests(requests, hospitalFilter.value), {
      ...requestView,
      mode: 'manage',
      onStatusSaved(statusLabel) {
        text('#hospital-request-message', `Request marked ${statusLabel.toLowerCase()}.`);
        render();
      }
    });
  }

  renderSearch();
  renderProfile();
}

function setupNavigation() {
  const navigation = $('.site-header .nav');

  if (navigation && !navigation.querySelector('a[href="emergency.html"]')) {
    const emergencyLink = make('a', 'btn red', 'Emergency Request +');

    emergencyLink.href = 'emergency.html';

    navigation.append(emergencyLink);
  }

  document.querySelectorAll('.nav a, .mobile-nav a').forEach(link => {
    if (new URL(link.href).pathname === location.pathname) {
      link.setAttribute('aria-current', 'page');
    }
  });
}

// Load the two JSON-backed collections before rendering page-specific data.
async function loadData() {
  try {
    [donors, requests] = await Promise.all([api('donors'), api('requests')]);

    if (!Array.isArray(donors) || !Array.isArray(requests)) {
      throw new Error('The server returned invalid data.');
    }

    activeDonor = donors.find(item => item.id === stored(activeKey)) || null;
  } catch (error) {
    loadingError = error.message;
  }

  render();
}

// Each page only binds controls that exist in its HTML.
async function init() {
  setupNavigation();
  setupDates();

  const networkPanel = $('.two-panel .map');

  if (networkPanel) {
    networkPanel.style.gridColumn = '1 / -1';
    networkPanel.style.minHeight = '240px';
  }

  const searchForm = $('#blood-search-form');

  if (searchForm) {
    text('#blood-search-form h1', 'Find blood donors.');

    text(
      '#blood-search-form .search-row .meta',
      'Search registered donors by required blood group'
    );

    const requestedGroup =
      new URLSearchParams(location.search).get('group') || stored('bePositiveLastRequestedGroup');

    if (groups.includes(requestedGroup)) {
      searchForm.querySelector(`input[value="${requestedGroup}"]`).checked = true;
    }

    searchForm.addEventListener('submit', event => {
      event.preventDefault();
      renderSearch();
    });

    searchForm.addEventListener('change', renderSearch);
  }

  if ($('#location-search-form')) {
    setupLocationSearch(place => {
      selectedLocation = place;
      renderSearch();
    });
  }

  const requestStatusFilter = $('#request-status-filter');
  if (requestStatusFilter) {
    const trackingId = new URLSearchParams(location.search).get('id');
    if (trackingId) {
      $('#request-status-controls').hidden = true;
      $('#tracked-request-return').hidden = false;
      text('#request-feed-heading', 'Track Request');
    }
    requestStatusFilter.addEventListener('change', render);
  }
  $('#hospital-request-status-filter')?.addEventListener('change', render);

  if ($('[data-record-feature]')) setupRecordLists();

  const ready = loadData();

  await setupForms(ready, () => ({ activeDonor, loadingError }));
}

init().catch(error => console.error('Unable to initialize BE POSITIVE:', error));
