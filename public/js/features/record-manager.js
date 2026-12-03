import { api, formatDate, localDate, make } from '../shared.js';

// The dashboard has editable lists. The public camps page only has a list.
export function setupRecordLists() {
  document.querySelectorAll('[data-record-feature]').forEach(section => {
    const endpoint = section.dataset.recordFeature;
    const inventory = endpoint === 'inventory';
    const form = section.querySelector('[data-record-form]');
    const list = section.querySelector('[data-record-list]');
    const notice = section.querySelector('[data-record-message]');
    const query = endpoint === 'camps' && !form ? 'camps?upcoming=true' : endpoint;
    // An empty ID means the form creates a record instead of updating it.
    let editingId = '';
    let busy = false;

    function resetForm() {
      editingId = '';
      form.reset();
      form.elements.save.textContent = inventory ? 'Add stock' : 'Add camp';
      form.elements.cancel.hidden = true;
    }

    function edit(record) {
      if (busy) return;
      editingId = record._id;
      if (inventory) {
        form.elements.bloodGroup.value = record.bloodGroup;
        form.elements.units.value = record.units;
      } else {
        form.elements.name.value = record.name;
        form.elements.venue.value = record.venue;
        form.elements.startsAt.value = localDate(new Date(record.startsAt)).slice(0, 16);
      }
      form.elements.save.textContent = 'Save changes';
      form.elements.cancel.hidden = false;
      notice.textContent = '';
      form.querySelector('input, select').focus();
    }

    function recordCard(record) {
      const card = make('article', 'feed-item');
      const details = make('div');
      const title = inventory ? `${record.bloodGroup} · ${record.units} unit(s)` : record.name;
      const summary = inventory
        ? `Updated ${formatDate(record.updatedAt)}`
        : `${record.venue} · ${formatDate(record.startsAt)}`;
      details.append(make('h3', '', title), make('p', 'meta', summary));
      card.append(details);

      return card;
    }

    async function refresh() {
      try {
        const records = await api(query);
        const empty = inventory
          ? 'No stock added yet.'
          : form
            ? 'No camps added yet.'
            : 'No upcoming camps.';
        list.replaceChildren(
          ...(records.length ? records.map(recordCard) : [make('p', 'meta', empty)])
        );
      } catch (error) {
        list.replaceChildren(make('p', 'form-message error', error.message));
      }
    }

    refresh();
  });
}
