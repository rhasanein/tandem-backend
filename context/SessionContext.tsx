import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collectionGroup, doc, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';

export interface Profile {
  firstName: string;
  instagramHandle: string | null;
}

export interface Membership {
  groupId: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt: Timestamp;
}

interface Session {
  /** False until we know who is signed in and which group they're in. */
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  /** The app shows one group at a time: the one they joined last. */
  membership: Membership | null;
}

const SessionContext = createContext<Session | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  // `undefined` means still loading, `null` means there isn't one.
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [membership, setMembership] = useState<Membership | null | undefined>(undefined);

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        // Reset in the same update, so nobody sees the last person's data.
        setUser(next);
        setProfile(undefined);
        setMembership(undefined);
      }),
    []
  );

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    const stopProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => setProfile(snap.exists() ? (snap.data() as Profile) : null),
      (err) => console.warn('profile listener stopped', err.code)
    );
    const stopMembership = onSnapshot(
      query(collectionGroup(db, 'members'), where('uid', '==', uid)),
      (snap) => {
        const all = snap.docs.map((d) => ({
          groupId: d.ref.parent.parent!.id,
          role: d.get('role'),
          joinedAt: d.get('joinedAt') as Timestamp,
        }));
        all.sort((a, b) => b.joinedAt.toMillis() - a.joinedAt.toMillis());
        setMembership(all[0] ?? null);
      },
      (err) => console.warn('membership listener stopped', err.code)
    );
    return () => {
      stopProfile();
      stopMembership();
    };
  }, [uid]);

  const ready =
    user === null || (user !== undefined && profile !== undefined && membership !== undefined);

  return (
    <SessionContext.Provider
      value={{ ready, user: user ?? null, profile: profile ?? null, membership: membership ?? null }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return context;
}

/** Where someone belongs, based on how far through sign-up they got. */
export function homeRoute({ user, profile, membership }: Session) {
  if (!user) return '/entry/login' as const;
  if (!profile) return '/entry/signup' as const;
  if (!membership) return '/entry/signup/join-friendgroup' as const;
  return '/tabs/explore' as const;
}
