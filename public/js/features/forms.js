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

