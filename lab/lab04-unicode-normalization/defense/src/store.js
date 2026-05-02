const {
  analyzeText,
  validateIdentifierSecure,
} = require('./security');

function createStore() {
  const accountsByRaw = new Map();
  const accountsByCanonical = new Map();

  function seed() {
    register({
      username: 'admin',
      password: 'admin-pass',
      displayName: 'Administrator',
      role: 'admin',
    });
    register({
      username: 'cafe',
      password: 'student-pass',
      displayName: 'Cafe Student',
      role: 'student',
    });
  }

  function register(input) {
    const username = String(input.username || '');
    const password = String(input.password || '');
    const displayName = String(input.displayName || username);
    const role = input.role || 'student';
    const validation = validateIdentifierSecure(username);

    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(username),
      };
    }

    if (accountsByCanonical.has(validation.canonical)) {
      return {
        ok: false,
        status: 409,
        error: 'canonical username already exists',
        canonical: validation.canonical,
        diagnostic: analyzeText(username),
      };
    }

    const account = {
      username,
      canonicalUsername: validation.canonical,
      password,
      displayName,
      role,
      createdInMode: 'defense',
    };

    accountsByRaw.set(username, account);
    accountsByCanonical.set(account.canonicalUsername, account);

    return {
      ok: true,
      account: publicAccount(account),
      diagnostic: analyzeText(username),
    };
  }

  function login(input) {
    const username = String(input.username || '');
    const password = String(input.password || '');
    const validation = validateIdentifierSecure(username);

    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(username),
      };
    }

    const account = accountsByCanonical.get(validation.canonical);
    if (!account || account.password !== password) {
      return {
        ok: false,
        status: 401,
        error: 'invalid credentials',
        canonical: validation.canonical,
        diagnostic: analyzeText(username),
      };
    }

    return {
      ok: true,
      account: publicAccount(account),
      diagnostic: analyzeText(username),
    };
  }

  function listAccounts() {
    return Array.from(accountsByRaw.values()).map(publicAccount);
  }

  function profile(username) {
    const validation = validateIdentifierSecure(username);
    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(username),
      };
    }

    const account = accountsByCanonical.get(validation.canonical);

    if (!account) {
      return {
        ok: false,
        status: 404,
        error: 'student profile not found',
      };
    }

    return {
      ok: true,
      account: publicAccount(account),
    };
  }

  function profileForSession(sessionAccount, requestedUsername) {
    if (!sessionAccount) {
      return {
        ok: false,
        status: 401,
        error: 'login required',
      };
    }

    const rawRequested = String(requestedUsername || '');
    const validation = validateIdentifierSecure(rawRequested);
    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(rawRequested),
      };
    }
    if (validation.canonical !== sessionAccount.canonicalUsername) {
      return {
        ok: false,
        status: 403,
        error: 'canonical profile ACL denied',
        acl: {
          checked: 'canonical username before profile lookup',
          sessionCanonicalUsername: sessionAccount.canonicalUsername,
          requestedCanonicalUsername: validation.canonical,
        },
      };
    }

    const account = accountsByCanonical.get(sessionAccount.canonicalUsername);
    if (!account) {
      return {
        ok: false,
        status: 404,
        error: 'student profile not found',
      };
    }

    const publicProfile = publicAccount(account);
    return {
      ok: true,
      account: publicProfile,
      acl: {
        checked: 'canonical username before profile lookup',
        sessionUsername: sessionAccount.username,
        sessionCanonicalUsername: sessionAccount.canonicalUsername,
        requestedUsername: rawRequested,
        requestedCanonicalUsername: validation.canonical,
        returnedUsername: publicProfile.username,
        returnedCanonicalUsername: publicProfile.canonicalUsername,
        bypassedCanonicalProfile: false,
      },
    };
  }

  function publicAccount(account) {
    return {
      username: account.username,
      canonicalUsername: account.canonicalUsername,
      displayName: account.displayName,
      role: account.role,
      createdInMode: account.createdInMode,
    };
  }

  seed();

  return {
    listAccounts,
    login,
    profile,
    profileForSession,
    register,
  };
}

module.exports = { createStore };
