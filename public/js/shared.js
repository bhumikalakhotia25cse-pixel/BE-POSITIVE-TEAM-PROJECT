export const $ = selector => document.querySelector(selector);

export const groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
export const activeKey = 'bePositiveActiveDonorId';

// Keep API data as text when inserting it into the page.
export function make(tag, className = '', text = '') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

export function text(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

export function message(form, value, kind = '') {
  const target = form.querySelector('.form-message');

  if (target) {
    target.textContent = value;
    target.className = `form-message ${kind}`.trim();
  }
}

// Demo sign-in and preferences use browser storage when it is available.
export function stored(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function contactKey(value) {
  const contact = String(value || '')
    .trim()
    .toLowerCase();

  return contact.includes('@') ? contact : contact.replace(/\D/g, '');
}

export function validContact(value) {
  return (
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ||
    (/^\+?[\d()\s-]+$/.test(value) && /^\d{8,15}$/.test(contactKey(value)))
  );
}

// Date inputs expect local clock time without a timezone suffix.
export function localDate(date = new Date()) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString();
}

export function formatDate(value) {
  const date = new Date(value);

  return value && !Number.isNaN(date.getTime()) ? date.toLocaleString() : 'Not specified';
}

// Give every page the same timeout and message for an unavailable API.
export async function api(endpoint, method = 'GET', data) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`/api/${endpoint}`, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
      signal: controller.signal
    });

    if (response.status === 204) return;
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'The request could not be completed.');
    }

    return result;
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error('The server took too long. Please try again.');
    }

    if (error instanceof TypeError || error instanceof SyntaxError) {
      throw new Error('Cannot connect to the API. Run npm start and open http://localhost:3000.');
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
