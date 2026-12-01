// Sign in with Apple + "Hide My Email" gives the app a random forwarding
// address like 2682xxxx@privaterelay.appleid.com. That is the real account
// email, but it looks like a glitch if shown to the user as-is.

export const isApplePrivateRelay = (email?: string | null): boolean =>
  /@privaterelay\.appleid\.com$/i.test((email || '').trim());

// Text to show next to "Log Out". Real emails are shown unchanged.
export const emailForDisplay = (email?: string | null): string =>
  isApplePrivateRelay(email) ? 'Signed in with Apple' : email || '';

// When Apple doesn't hand over a name (it only does on the very first
// authorisation) the backend falls back to a username built from the relay
// address, e.g. "2682m8tbzpprivaterelay-appleid-com". Treat that as "no name".
export const isRelayDerivedName = (name?: string | null): boolean =>
  /privaterelay[\s._-]*appleid/i.test((name || '').trim());

// Returns the name, or '' when it's only a relay-address placeholder.
export const cleanDisplayName = (name?: string | null): string =>
  isRelayDerivedName(name) ? '' : (name || '').trim();
