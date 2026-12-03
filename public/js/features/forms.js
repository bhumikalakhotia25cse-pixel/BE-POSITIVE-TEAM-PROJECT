import {
  $,
  activeKey,
  api,
  contactKey,
  groups,
  localDate,
  make,
  message,
  store,
  text,
  validContact
} from '../shared.js';

const oneHour = 60 * 60 * 1000;

function editingProfile() {
  return new URLSearchParams(location.search).get('edit') === '1';
}

function validate(form, data) {
  if ('contact' in data && !validContact(data.contact)) {
    throw new Error('Enter a valid email or a phone number with 8–15 digits.');
  }
  if ('bloodGroup' in data && !groups.includes(data.bloodGroup)) {
    throw new Error('Choose a valid blood group.');
  }

  if (form.id === 'donor-form') {
    if (data.name.length < 2 || data.location.length < 2) {
      throw new Error('Enter your name and location using at least two characters.');
    }
    if (data.lastDonation && data.lastDonation > localDate().slice(0, 10)) {
      throw new Error('Last donation cannot be in the future.');
    }
  }

  if (form.id === 'emergency-form') {
    data.units = Number(data.units);
    if (!Number.isInteger(data.units) || data.units < 1 || data.units > 100) {
      throw new Error('Enter a whole number of units between 1 and 100.');
    }
    if (data.patient.length < 2 || data.hospital.length < 2) {
      throw new Error('Enter a patient name and hospital using at least two characters.');
    }
    if (!(new Date(data.requiredBy).getTime() > Date.now())) {
      throw new Error('Required-by date and time must be in the future.');
    }

    // Convert the device's local date and time to UTC before saving the request.
    data.requiredBy = new Date(data.requiredBy).toISOString();
  }
}

async function signIn(data) {
  const records = await api('donors');
  const donor = records.find(item => contactKey(item.contact) === contactKey(data.contact));
  if (!donor) throw new Error('No donor profile found. Please register as a donor first.');
  if (!store(activeKey, donor.id))
    throw new Error('Enable browser storage to select your profile.');
  window.location.href = 'profile.html';
}

async function saveDonor(form, data, activeDonor) {
  const edit = editingProfile();
  if (edit && !activeDonor) throw new Error('Sign in before editing your profile.');

  const endpoint = edit ? `donors/${encodeURIComponent(activeDonor.id)}` : 'donors';
  const result = await api(endpoint, edit ? 'PATCH' : 'POST', data);
  if (!store(activeKey, result.donor.id)) {
    message(form, 'Profile saved. Enable browser storage, then sign in to view it.', 'success');
    return;
  }
  window.location.href = 'profile.html';
}

function setSuggestedDeadline(input) {
  input.value = localDate(new Date(Date.now() + oneHour)).slice(0, 16);
}

function setMinimumDeadline(input) {
  input.min = localDate().slice(0, 16);
}

async function submitRequest(form, data) {
  const result = await api('requests', 'POST', data);
  store('bePositiveLastRequestedGroup', data.bloodGroup);
  form.reset();
  setSuggestedDeadline(form.elements.requiredBy);
  setMinimumDeadline(form.elements.requiredBy);
  message(form, result.message, 'success');

  const searchLink = make('a', 'btn dark', 'Find matching donors →');
  searchLink.href = `find-blood.html?group=${encodeURIComponent(data.bloodGroup)}`;
  const trackLink = make('a', 'btn', 'Track this request →');
  trackLink.href = `requests.html?id=${encodeURIComponent(result.request.id)}`;

  form.querySelector('[data-request-links]')?.remove();
  const links = make('div', 'feature-actions request-links');
  links.dataset.requestLinks = 'true';
  links.append(trackLink, searchLink);
  form.append(links);
}

export function setupDates() {
  const lastDonation = $('#last-donation');
  if (lastDonation) lastDonation.max = localDate().slice(0, 10);

  const requiredBy = $('#emergency-form [name="requiredBy"]');
  if (!requiredBy) return;

  requiredBy.setAttribute('aria-label', 'Required by: date and time');
  requiredBy.setAttribute('aria-describedby', 'required-by-hint');

  const hint = make(
    'p',
    '',
    'Choose both a date and a time, including AM/PM if shown. Times use your device’s local time. The suggested deadline is one hour from now; change it as needed.'
  );
  hint.id = 'required-by-hint';
  requiredBy.after(hint);

  if (!requiredBy.value && !requiredBy.validity.badInput) setSuggestedDeadline(requiredBy);
  setMinimumDeadline(requiredBy);

  // Recalculate the minimum when a user returns to a form left open earlier.
  requiredBy.addEventListener('focus', () => setMinimumDeadline(requiredBy));
  requiredBy.addEventListener('input', () => {
    requiredBy.setCustomValidity('');
    message($('#emergency-form'), '');
  });
  requiredBy.addEventListener('invalid', () => {
    const error = requiredBy.validity.rangeUnderflow
      ? 'Choose a deadline later than the current date and time.'
      : 'Complete both the date and time, including AM/PM if shown.';
    message($('#emergency-form'), error, 'error');
  });
}

export async function setupForms(ready, getPageState) {
  const signin = $('#signin-form');
  if (signin) {
    const password = signin.elements.password;
    password.required = false;
    password.disabled = true;
    password.placeholder = 'Not used in this demo';
    message(
      signin,
      'Demo sign-in: use your registered phone or email. No password authentication is provided.'
    );
  }

  for (const form of document.querySelectorAll('form[data-endpoint]')) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (form.dataset.busy === 'true' || !form.reportValidity()) return;

      const button = form.querySelector('button');
      const label = button.textContent;
      form.dataset.busy = 'true';
      button.disabled = true;
      button.textContent = 'Saving…';

      try {
        await ready;
        const data = {};
        for (const [key, value] of new FormData(form)) data[key] = String(value).trim();
        validate(form, data);

        if (form.id === 'signin-form') await signIn(data);
        else if (form.id === 'donor-form') await saveDonor(form, data, getPageState().activeDonor);
        else await submitRequest(form, data);
      } catch (error) {
        message(form, error.message, 'error');
      } finally {
        form.dataset.busy = 'false';
        button.disabled = false;
        button.textContent = label;
      }
    });
  }

  // Profile edit fields depend on the donor loaded by the shared page script.
  await ready;
  const donorForm = $('#donor-form');
  if (!donorForm || !editingProfile()) return;

  const { activeDonor, loadingError } = getPageState();
  if (!activeDonor) {
    message(donorForm, loadingError || 'Please sign in before editing a profile.', 'error');
    return;
  }

  for (const field of ['name', 'contact', 'bloodGroup', 'location', 'lastDonation']) {
    donorForm.elements[field].value = activeDonor[field] || '';
  }
  donorForm.querySelector('button').textContent = 'Save Profile →';
  text('main h1', 'Edit your profile.');
}
