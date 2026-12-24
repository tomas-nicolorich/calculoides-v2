// Signing out leaves no screen of this User behind. The tab that signs out loads
// anew; this takes care of the other tabs, and of pages kept for Back.
import { useEffect } from 'react';

const CHANNEL = 'calculoides.signedOut';

/** Tells every other tab. */
export function announceSignOut(): void {
  const channel = new BroadcastChannel(CHANNEL);
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a BroadcastChannel only reaches its own origin, and takes no target
  channel.postMessage(null);
  channel.close();
}

/** A page the browser kept for Back asks the server again who is logged in. */
function reloadIfKept(event: PageTransitionEvent): void {
  if (event.persisted) {
    window.location.reload();
  }
}

/** For the screens of a logged-in User. */
export function useLeaveAfterSignOut(): void {
  useEffect(() => {
    const channel = new BroadcastChannel(CHANNEL);
    channel.addEventListener('message', () => {
      window.location.replace('/login');
    });
    window.addEventListener('pageshow', reloadIfKept);
    return () => {
      channel.close();
      window.removeEventListener('pageshow', reloadIfKept);
    };
  }, []);
}
