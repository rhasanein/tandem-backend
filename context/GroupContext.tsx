import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  Timestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useSession } from './SessionContext';

export interface Member {
  id: string;
  firstName: string;
  role: 'owner' | 'admin' | 'member';
}

export interface BucketItem {
  id: string;
  title: string;
  /** null means it's on the shared list. */
  ownerUid: string | null;
  completed: boolean;
}

export interface Memory {
  id: string;
  photoPath: string;
  itemTitle: string | null;
  createdByName: string;
  createdAt: Timestamp;
}

export interface Activity {
  id: string;
  type: 'item_added' | 'item_completed' | 'memory_added';
  actorName: string;
  itemTitle: string | null;
}

interface GroupData {
  groupId: string | null;
  members: Member[];
  items: BucketItem[];
  memories: Memory[];
  activity: Activity[];
}

const GroupContext = createContext<GroupData | undefined>(undefined);

/** Live list of a collection inside the group. */
function useGroupCollection<T>(groupId: string | null, name: string, ...rest: QueryConstraint[]) {
  const [docs, setDocs] = useState<T[]>([]);
  useEffect(() => {
    setDocs([]);
    if (!groupId) return;
    return onSnapshot(
      query(collection(db, 'groups', groupId, name), ...rest),
      (snap) => setDocs(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T)),
      // This is what happens when someone is removed while the app is open.
      (err) => {
        console.warn(`${name} listener stopped`, err.code);
        setDocs([]);
      }
    );
    // `rest` is the same on every render, so it doesn't need to be here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, name]);
  return docs;
}

export function GroupProvider({ children }: { children: React.ReactNode }) {
  const groupId = useSession().membership?.groupId ?? null;
  const members = useGroupCollection<Member>(groupId, 'members', orderBy('joinedAt'));
  const items = useGroupCollection<BucketItem>(groupId, 'items', orderBy('createdAt'));
  const memories = useGroupCollection<Memory>(
    groupId,
    'memories',
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  const activity = useGroupCollection<Activity>(
    groupId,
    'activity',
    orderBy('createdAt', 'desc'),
    limit(5)
  );

  return (
    <GroupContext.Provider value={{ groupId, members, items, memories, activity }}>
      {children}
    </GroupContext.Provider>
  );
}

export function useGroup() {
  const context = useContext(GroupContext);
  if (context === undefined) {
    throw new Error('useGroup must be used within a GroupProvider');
  }
  return context;
}
