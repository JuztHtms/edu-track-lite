import { apiRequest } from './api.js';

export async function registerUser(payload) {
  return apiRequest('register.php', {
    method: 'POST',
    body: {
      name: payload.name,
      email: payload.email,
      password: payload.password,
      student_id: payload.student_id,
      program_study: payload.program_study,
    },
    notifyUnauthorized: false,
  });
}

export async function loginUser(credentials) {
  return apiRequest('login.php', {
    method: 'POST',
    body: {
      email: credentials.email,
      password: credentials.password,
    },
    notifyUnauthorized: false,
  });
}

export async function logoutUser() {
  return apiRequest('logout.php', {
    method: 'POST',
    notifyUnauthorized: false,
  });
}

export async function fetchCurrentUser() {
  return apiRequest('me.php', {
    method: 'GET',
    notifyUnauthorized: false,
  });
}

export async function checkApiHealth() {
  return apiRequest('health.php', {
    method: 'GET',
    notifyUnauthorized: false,
  });
}
