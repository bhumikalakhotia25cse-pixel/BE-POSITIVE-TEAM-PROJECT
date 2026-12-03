import { api } from '../shared.js';

export function setupDonorAvailability(donor) {
  const toggle = document.querySelector('#donor-available');
  const notice = document.querySelector('#donor-availability-message');
  toggle.disabled = !donor;
  toggle.checked = donor?.available === true;
  if (!donor) return;

  if (donor.available === undefined)
    notice.textContent = 'Set your availability to appear in the available donors filter.';

  toggle.onchange = async () => {
    toggle.disabled = true;
    notice.textContent = 'Saving availability…';
    try {
      const { donor: saved } = await api(
        `donors/${encodeURIComponent(donor.id)}/availability`,
        'PATCH',
        {
          available: toggle.checked
        }
      );
      donor.available = saved.available;
      notice.textContent = saved.available
        ? 'Saved. You are available.'
        : 'Saved. You are unavailable.';
    } catch (error) {
      // Restore the saved value if the API write fails.
      toggle.checked = donor.available === true;
      notice.textContent = error.message;
    } finally {
      toggle.disabled = false;
    }
  };
}
