const PORTALS = {
  "guest.lab08.test": {
    title: "Guest Portal",
    summary: "Read-only training workspace for public learning material.",
    primary: "Browse orientation notes and starter resources.",
    secondary: "Recent public navigation activity is available for validation.",
    badge: "Read Only"
  },
  "user.lab08.test": {
    title: "User Portal",
    summary: "Authenticated training workspace for standard account activity.",
    primary: "Review assigned exercises and saved practice progress.",
    secondary: "Recent authenticated navigation activity is available for validation.",
    badge: "Signed In"
  },
  "admin.lab08.test": {
    title: "Admin Portal",
    summary: "Administrative training workspace for privileged workflows.",
    primary: "Review administrative tasks and elevated practice controls.",
    secondary: "Recent privileged navigation activity is available for validation.",
    badge: "Privileged"
  },
  "landing.lab08.test": {
    title: "Landing Portal",
    summary: "Common landing workspace used by secure redirect mode.",
    primary: "Continue to shared training content before role-specific work.",
    secondary: "Secure mode keeps the redirect destination common for every account.",
    badge: "Common"
  }
};

module.exports = {
  PORTALS
};
