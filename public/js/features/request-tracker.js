import { $, api, formatDate, make } from '../shared.js';

const requestStatusLabels = {
  open: 'Open',
  fulfilled: 'Fulfilled',
  cancelled: 'Cancelled',
  expired: 'Expired'
};

function trackedRequestStatus(request) {
  // Expiration is derived from the deadline so old records need no migration.
  const status = request.status || 'open';
  if (status === 'open' && !(new Date(request.requiredBy).getTime() > Date.now())) return 'expired';
  return status;
}

export function filterTrackedRequests(requests, status, requestId) {
  return requests
    .filter(request => {
      if (requestId) return request.id === requestId;
      return status === 'all' || trackedRequestStatus(request) === status;
    })
    .reverse();
}

function requestStatusControl(request, onSaved) {
  const form = make('form', 'request-status-form');
  const label = make('label', '', 'Set status');
  const select = make('select');
  const button = make('button', 'btn dark', 'Save status');
  const notice = make('p', 'form-message');
  notice.setAttribute('role', 'status');

  const status = trackedRequestStatus(request);
  const canOpen = new Date(request.requiredBy).getTime() > Date.now();
  select.add(new Option('Choose a status', '', true, true));
  for (const value of ['open', 'fulfilled', 'cancelled']) {
    if (value !== 'open' || canOpen) select.add(new Option(requestStatusLabels[value], value));
  }
  if (status !== 'expired') select.value = status;
  select.required = true;
  label.append(select);
  form.append(label, button, notice);

  form.addEventListener('submit', async event => {
    event.preventDefault();
    button.disabled = true;
    select.disabled = true;
    notice.textContent = 'Saving status…';
    try {
      const result = await api(`requests/${encodeURIComponent(request.id)}/status`, 'PATCH', {
        status: select.value
      });
      // The dashboard and its counters share the same request object.
      Object.assign(request, result.request);
      onSaved(requestStatusLabels[result.request.status]);
    } catch (error) {
      notice.textContent = error.message;
    } finally {
      button.disabled = false;
      select.disabled = false;
    }
  });

  return form;
}

// Volunteer for a blood request
function helpButton(request, activeDonor) {
  const helped = activeDonor && (request.volunteers || []).includes(activeDonor.id);

  const button = make('button', 'btn dark', helped ? 'Interest recorded ✓' : 'I can help →');

  button.type = 'button';
  button.disabled = Boolean(helped);

  button.addEventListener('click', async () => {
    if (!activeDonor) {
      window.location.href = 'signin.html';
      return;
    }

    button.disabled = true;
    button.textContent = 'Saving…';

    try {
      const result = await api(`requests/${encodeURIComponent(request.id)}/volunteers`, 'POST', {
        donorId: activeDonor.id
      });

      request.volunteers = result.request.volunteers;

      button.textContent = 'Interest recorded ✓';

      button.after(
        make(
          'p',
          'meta',
          'Interest saved in this demo. Coordinate with the hospital; no notification was sent.'
        )
      );
    } catch (error) {
      button.disabled = false;
      button.textContent = 'Try again →';

      const previous = button.parentElement.querySelector('[role="alert"]');

      if (previous) previous.remove();

      const note = make('p', 'form-message error', error.message);

      note.setAttribute('role', 'alert');
      button.after(note);
    }
  });

  return button;
}

// Render blood requests
export function renderRequests(
  selector,
  records,
  { activeDonor, loadingError, mode = 'feed', onStatusSaved }
) {
  const container = $(selector);

  if (!container) return;

  container.setAttribute('aria-live', 'polite');
  container.replaceChildren();

  if (loadingError || !records.length) {
    container.append(make('p', 'meta', loadingError || 'No blood requests match.'));

    return;
  }

  records.forEach(request => {
    const article = make('article', 'feed-item');
    const details = make('div');
    const status = mode === 'feed' ? 'open' : trackedRequestStatus(request);

    details.append(
      make('h3', '', `${request.bloodGroup} NEEDED`),

      make(
        'div',
        'meta',
        `${request.hospital} • ${request.units} unit(s) • Required by ${formatDate(request.requiredBy)}`
      )
    );

    if (mode !== 'feed')
      details.append(make('span', 'tag request-status', requestStatusLabels[status] || status));
    article.append(details);
    if (mode === 'manage') {
      article.append(requestStatusControl(request, onStatusSaved));
    } else if (status === 'open' && new Date(request.requiredBy).getTime() > Date.now()) {
      article.append(helpButton(request, activeDonor));
    }

    container.append(article);
  });
}
