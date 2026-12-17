import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import api, { API_URL, setAccessToken, getAccessToken, setAuthFailureHandler } from './api';

// `api` is our configured instance; refreshSession() uses the plain `axios` object.
// So we need one mock for each.
let apiMock;
let axiosMock;
let onAuthFailure;

beforeEach(() => {
  apiMock = new MockAdapter(api);
  axiosMock = new MockAdapter(axios);
  onAuthFailure = jest.fn();
  setAuthFailureHandler(onAuthFailure);
  setAccessToken('old-token');
});

afterEach(() => {
  apiMock.restore();
  axiosMock.restore();
  setAccessToken(null);
  setAuthFailureHandler(null);
});

const expired = { success: false, message: 'Access token expired', code: 'TOKEN_EXPIRED' };

test('sends the access token in the Authorization header', async () => {
  apiMock.onGet('/users').reply((config) => [200, { auth: config.headers.Authorization }]);
  const { data } = await api.get('/users');
  expect(data.auth).toBe('Bearer old-token');
});

test('on TOKEN_EXPIRED it refreshes once and replays the request with the new token', async () => {
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(200, { token: 'new-token' });
  apiMock
    .onGet('/users')
    .replyOnce(401, expired)
    .onGet('/users')
    .reply((config) => [200, { auth: config.headers.Authorization }]);

  const { data } = await api.get('/users');

  expect(data.auth).toBe('Bearer new-token');
  expect(getAccessToken()).toBe('new-token');
  expect(axiosMock.history.post.filter((r) => r.url.endsWith('/auth/refresh'))).toHaveLength(1);
  expect(onAuthFailure).not.toHaveBeenCalled();
});

test('several requests expiring at the same time share ONE refresh call', async () => {
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(
    () => new Promise((resolve) => setTimeout(() => resolve([200, { token: 'new-token' }]), 30))
  );
  // each URL fails once with TOKEN_EXPIRED, then succeeds
  ['/a', '/b', '/c'].forEach((url) => {
    apiMock.onGet(url).replyOnce(401, expired).onGet(url).reply(200, { ok: url });
  });

  const results = await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);

  expect(results.map((r) => r.data.ok)).toEqual(['/a', '/b', '/c']);
  // the server rotates refresh tokens, so two calls would look like token theft
  expect(axiosMock.history.post.filter((r) => r.url.endsWith('/auth/refresh'))).toHaveLength(1);
});

test('if the refresh fails, the session is cleared via the failure handler', async () => {
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(401, { code: 'INVALID_REFRESH' });
  apiMock.onGet('/users').reply(401, expired);

  await expect(api.get('/users')).rejects.toBeTruthy();
  expect(onAuthFailure).toHaveBeenCalledTimes(1);
});

test('a request is retried only once (no infinite loop)', async () => {
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(200, { token: 'new-token' });
  apiMock.onGet('/users').reply(401, expired); // still expired after the refresh

  await expect(api.get('/users')).rejects.toBeTruthy();
  expect(apiMock.history.get).toHaveLength(2); // original + exactly one retry
});

test('a wrong password (401 from /auth/login) does NOT refresh and does NOT log out', async () => {
  // This was the old bug: any 401 redirected the page and the error message vanished.
  apiMock.onPost('/auth/login').reply(401, { message: 'Invalid email or password', code: 'INVALID_CREDENTIALS' });

  await expect(api.post('/auth/login', { email: 'a@b.com', password: 'x' })).rejects.toBeTruthy();

  expect(axiosMock.history.post).toHaveLength(0);
  expect(onAuthFailure).not.toHaveBeenCalled();
});

test('an invalid token on a normal request ends the session', async () => {
  apiMock.onGet('/users').reply(401, { code: 'INVALID_TOKEN' });
  await expect(api.get('/users')).rejects.toBeTruthy();
  expect(onAuthFailure).toHaveBeenCalledTimes(1);
});

test('a network error does not touch the session', async () => {
  apiMock.onGet('/users').networkError();
  await expect(api.get('/users')).rejects.toBeTruthy();
  expect(onAuthFailure).not.toHaveBeenCalled();
  expect(getAccessToken()).toBe('old-token');
});

test('403 (wrong role) does not log the user out', async () => {
  apiMock.onGet('/users').reply(403, { message: 'Access denied', code: 'FORBIDDEN' });
  await expect(api.get('/users')).rejects.toBeTruthy();
  expect(onAuthFailure).not.toHaveBeenCalled();
});
