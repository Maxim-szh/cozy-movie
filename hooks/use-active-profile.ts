'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'cmr:active-member-id';
const CHANGE_EVENT = 'cmr:active-profile-changed';

/** No login, no PIN — just "which of the two of you is looking at this
 * screen right now", remembered per browser/device via localStorage. Meant
 * for trusted home use only (see README).
 *
 * Every component that calls this hook gets its OWN React state, but they
 * all read/write the same localStorage key. Without the event below, calling
 * `clear()` in one component (e.g. the Settings page) would update that
 * component's state and localStorage, but a DIFFERENT component instance
 * (e.g. the layout guard deciding whether to redirect to the profile picker)
 * would never find out and would keep showing its stale value — which is
 * exactly the "can't sign out" bug this fixes. Dispatching a custom event on
 * every change, and having every instance listen for it, keeps all of them
 * in sync immediately. */
export function useActiveProfile() {
  const [memberId, setMemberIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMemberIdState(localStorage.getItem(STORAGE_KEY));
    setLoading(false);

    function handleChange() {
      setMemberIdState(localStorage.getItem(STORAGE_KEY));
    }

    window.addEventListener(CHANGE_EVENT, handleChange);
    window.addEventListener('storage', handleChange); // syncs across tabs/devices sharing storage
    return () => {
      window.removeEventListener(CHANGE_EVENT, handleChange);
      window.removeEventListener('storage', handleChange);
    };
  }, []);

  const setMemberId = useCallback((id: string) => {
    localStorage.setItem(STORAGE_KEY, id);
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setMemberIdState(id);
  }, []);

  const clear = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(CHANGE_EVENT));
    setMemberIdState(null);
  }, []);

  return { memberId, loading, setMemberId, clear };
}
