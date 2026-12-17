import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import api, { API_URL, getAccessToken, setAccessToken } from '../api/api';
import { AuthProvider, useAuth } from './AuthContext';

let apiMock;
let axiosMock;
let auth; // the latest value from useAuth()

const Probe = () => {
  auth = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(auth.loading)}</span>
      <span data-testid="user">{auth.user ? `${auth.user.name}:${auth.user.role}` : 'nobody'}</span>
    </div>
  );
};

const renderProvider = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );

const memberPayload = { _id: '1', name: 'Mia', email: 'mia@test.com', role: 'member', token: 'access-1' };

beforeEach(() => {
  apiMock = new MockAdapter(api);
  axiosMock = new MockAdapter(axios);
  localStorage.clear();
  setAccessToken(null);
});

afterEach(() => {
  apiMock.restore();
  axiosMock.restore();
});

test('a first-time visitor is NOT sent to the refresh endpoint', async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
  expect(screen.getByTestId('user')).toHaveTextContent('nobody');
  expect(axiosMock.history.post).toHaveLength(0);
});

test('a returning visitor gets their session restored from the refresh cookie', async () => {
  localStorage.setItem('gymm_session', '1');
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(200, memberPayload);

  renderProvider();

  await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('Mia:member'));
  expect(getAccessToken()).toBe('access-1');
});

test('if the refresh cookie is no longer valid the visitor is logged out cleanly', async () => {
  localStorage.setItem('gymm_session', '1');
  axiosMock.onPost(`${API_URL}/auth/refresh`).reply(401, { code: 'INVALID_REFRESH' });

  renderProvider();

  await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
  expect(screen.getByTestId('user')).toHaveTextContent('nobody');
  expect(localStorage.getItem('gymm_session')).toBeNull();
});

test('login stores the token in memory (not in localStorage) and sets the user', async () => {
  apiMock.onPost('/auth/login').reply(200, memberPayload);
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

  await act(async () => {
    await auth.login('mia@test.com', 'Passw0rd!');
  });

  expect(screen.getByTestId('user')).toHaveTextContent('Mia:member');
  expect(getAccessToken()).toBe('access-1');
  expect(localStorage.getItem('token')).toBeNull(); // the old code kept the token here
  expect(auth.isMember).toBe(true);
  expect(auth.isAdmin).toBe(false);
});

test('a failed login throws and leaves the user logged out', async () => {
  apiMock.onPost('/auth/login').reply(401, { message: 'Invalid email or password' });
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

  await act(async () => {
    await expect(auth.login('mia@test.com', 'wrong')).rejects.toBeTruthy();
  });

  expect(screen.getByTestId('user')).toHaveTextContent('nobody');
});

test('logout calls the API and clears everything, even if the API call fails', async () => {
  apiMock.onPost('/auth/login').reply(200, memberPayload);
  apiMock.onPost('/auth/logout').networkError();
  renderProvider();
  await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
  await act(async () => {
    await auth.login('mia@test.com', 'Passw0rd!');
  });

  await act(async () => {
    await auth.logout();
  });

  expect(screen.getByTestId('user')).toHaveTextContent('nobody');
  expect(getAccessToken()).toBeNull();
  expect(localStorage.getItem('gymm_session')).toBeNull();
});
