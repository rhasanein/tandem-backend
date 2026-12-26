import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collectionGroup, doc, onSnapshot, query, Timestamp, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import type { RequestStatus } from '@/lib/api';
import type { Role } from '@/lib/roles';

export interface Profile {
  firstName: string;
  instagramHandle: string | null;
}

export interface Membership {
  groupId: string;
  role: Role;
  joinedAt: Timestamp;
}

export interface JoinRequest {
  groupId: string;
  groupName: string;
  status: RequestStatus;
  createdAt: Timestamp;
}

interface Session {
  /** False until we know who is signed in and which group they're in. */
  ready: boolean;
  user: User | null;
  profile: Profile | null;
  /** The app shows one group at a time: the one they joined last. */
  membership: Membership | null;
  /** The last group they asked to join, even if it's been answered. */
  joinRequest: JoinRequest | null;
  /** Looks up their group again, for when they've lost access to it. */
  recheckMembership: () => void;
}

const SessionContext = createContext<Session | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  // `undefined` means still loading, `null` means there isn't one.
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [membership, setMembership] = useState<Membership | null | undefined>(undefined);
  const [joinRequest, setJoinRequest] = useState<JoinRequest | null | undefined>(undefined);
  const [checks, setChecks] = useState(0);

  useEffect(
    () =>
      onAuthStateChanged(auth, (next) => {
        // Reset in the same update, so nobody sees the last person's data.
        setUser(next);
        setProfile(undefined);
        setMembership(undefined);
        setJoinRequest(undefined);
      }),
    []
  );

  const uid = user?.uid;
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      doc(db, 'users', uid),
      (snap) => setProfile(snap.exists() ? (snap.data() as Profile) : null),
      (err) => console.warn('profile listener stopped', err.code)
    );
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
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
  }, [uid, checks]);

  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(collectionGroup(db, 'joinRequests'), where('uid', '==', uid)),
      (snap) => {
        const all = snap.docs.map((d) => ({
          ...(d.data() as Omit<JoinRequest, 'groupId'>),
          groupId: d.ref.parent.parent!.id,
        }));
        all.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
        setJoinRequest(all[0] ?? null);
      },
      (err) => {
        console.warn('join request listener stopped', err.code);
        // The app works without this, so don't leave them on a loading screen.
        setJoinRequest(null);
      }
    );
  }, [uid]);

  const recheckMembership = useCallback(() => {
    setMembership(undefined);
    setChecks((n) => n + 1);
  }, []);

  const ready =
    user === null ||
    (user !== undefined &&
      profile !== undefined &&
      membership !== undefined &&
      joinRequest !== undefined);

  return (
    <SessionContext.Provider
      value={{
        ready,
        user: user ?? null,
        profile: profile ?? null,
        membership: membership ?? null,
        joinRequest: joinRequest ?? null,
        recheckMembership,
      }}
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
export function homeRoute({
  user,
  profile,
  membership,
  joinRequest,
}: Pick<Session, 'user' | 'profile' | 'membership' | 'joinRequest'>) {
  if (!user) return '/entry/login' as const;
  if (!profile) return '/entry/signup' as const;
  if (!membership) {
    // An accepted request with no membership means they left or were removed.
    return joinRequest && joinRequest.status !== 'accepted'
      ? ('/entry/signup/waiting' as const)
      : ('/entry/signup/join-friendgroup' as const);
  }
  return '/tabs/explore' as const;
}
