const {
  analyzeText,
  normalizeIdentifier,
  validateIdentifierRaw,
  validateIdentifierSecure,
} = require('./security');

function createStore(mode = 'insecure') {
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
    const canonical = normalizeIdentifier(username);
    const validation = mode === 'secure'
      ? validateIdentifierSecure(username)
      : validateIdentifierRaw(username);

    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(username),
      };
    }

    if (mode === 'secure') {
      if (accountsByCanonical.has(validation.canonical)) {
        return {
          ok: false,
          status: 409,
          error: 'canonical username already exists',
          canonical: validation.canonical,
          diagnostic: analyzeText(username),
        };
      }
    } else if (accountsByRaw.has(username)) {
      return {
        ok: false,
        status: 409,
        error: 'raw username already exists',
        canonical,
        diagnostic: analyzeText(username),
      };
    }

    const account = {
      username,
      canonicalUsername: mode === 'secure' ? validation.canonical : canonical,
      password,
      displayName,
      role,
      createdInMode: mode,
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
    const canonical = normalizeIdentifier(username);
    const validation = mode === 'secure' ? validateIdentifierSecure(username) : { ok: true, canonical };

    if (!validation.ok) {
      return {
        ok: false,
        status: 400,
        error: validation.error,
        diagnostic: analyzeText(username),
      };
    }

    const key = mode === 'secure' ? validation.canonical : canonical;
    const account = accountsByCanonical.get(key);
    if (!account || account.password !== password) {
      return {
        ok: false,
        status: 401,
        error: 'invalid credentials',
        canonical: key,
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
    const key = mode === 'secure'
      ? normalizeIdentifier(String(username || '')).trim()
      : normalizeIdentifier(String(username || ''));
    const account = accountsByCanonical.get(key);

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
    const requestedCanonical = normalizeIdentifier(rawRequested);

    if (mode === 'secure') {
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
    } else if (rawRequested !== sessionAccount.username) {
      return {
        ok: false,
        status: 403,
        error: 'raw profile ACL denied',
        acl: {
          checked: 'raw username before canonical profile lookup',
          sessionUsername: sessionAccount.username,
          requestedUsername: rawRequested,
        },
      };
    }

    const key = mode === 'secure' ? sessionAccount.canonicalUsername : requestedCanonical;
    const account = accountsByCanonical.get(key);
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
        checked: mode === 'secure'
          ? 'canonical username before profile lookup'
          : 'raw username before canonical profile lookup',
        sessionUsername: sessionAccount.username,
        sessionCanonicalUsername: sessionAccount.canonicalUsername,
        requestedUsername: rawRequested,
        requestedCanonicalUsername: requestedCanonical,
        returnedUsername: publicProfile.username,
        returnedCanonicalUsername: publicProfile.canonicalUsername,
        bypassedCanonicalProfile: mode === 'insecure' && publicProfile.username !== sessionAccount.username,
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
