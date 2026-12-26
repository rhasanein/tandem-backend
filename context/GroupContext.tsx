import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  QueryConstraint,
  Timestamp,
  where,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { canAnswerRequests, type Role } from '@/lib/roles';
import { useSession } from './SessionContext';

export interface Member {
  id: string;
  firstName: string;
  role: Role;
}

/** Someone waiting to be let in. The id is their uid. */
export interface PendingRequest {
  id: string;
  firstName: string;
}

export interface BucketItem {
  id: string;
  title: string;
  /** null means it's on the shared list. */
  ownerUid: string | null;
  completed: boolean;
  completedBy: string | null;
}

export interface Memory {
  id: string;
  photoPath: string;
  /** The thing on the list it's a photo of. */
  itemId: string | null;
  itemTitle: string | null;
  createdBy: string;
  createdByName: string;
  createdAt: Timestamp;
}

export interface Activity {
  id: string;
  type: 'item_added' | 'item_completed' | 'memory_added';
  actorUid: string;
  actorName: string;
  itemTitle: string | null;
  createdAt: Timestamp;
}

interface GroupData {
  groupId: string | null;
  /** Empty until it loads. */
  groupName: string;
  members: Member[];
  items: BucketItem[];
  memories: Memory[];
  activity: Activity[];
  /** Always empty for people who can't answer them. */
  requests: PendingRequest[];
}

const GroupContext = createContext<GroupData | undefined>(undefined);

function useGroupName(groupId: string | null) {
  const [name, setName] = useState('');
  useEffect(() => {
    setName('');
    if (!groupId) return;
    return onSnapshot(
      doc(db, 'groups', groupId),
      (snap) => setName(snap.get('name') ?? ''),
      (err) => console.warn('group listener stopped', err.code)
    );
  }, [groupId]);
  return name;
}

/** Live list of a collection inside the group. */
function useGroupCollection<T>(
  groupId: string | null,
  name: string,
  onDenied: (() => void) | null,
  ...rest: QueryConstraint[]
) {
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
        if (err.code === 'permission-denied') onDenied?.();
      }
    );
    // `rest` and `onDenied` never change, so they don't need to be here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupId, name]);
  return docs;
}

export function GroupProvider({ children }: { children: React.ReactNode }) {
  const { membership, recheckMembership } = useSession();
  const groupId = membership?.groupId ?? null;
  const groupName = useGroupName(groupId);
  // One listener is enough to notice they were removed. Their own membership
  // query notices too, but it can take several seconds.
  const members = useGroupCollection<Member>(
    groupId,
    'members',
    recheckMembership,
    orderBy('joinedAt')
  );
  const items = useGroupCollection<BucketItem>(
    groupId,
    'items',
    null,
    orderBy('createdAt')
  );
  const memories = useGroupCollection<Memory>(
    groupId,
    'memories',
    null,
    orderBy('createdAt', 'desc'),
    limit(30)
  );
  const activity = useGroupCollection<Activity>(
    groupId,
    'activity',
    null,
    orderBy('createdAt', 'desc'),
    limit(10)
  );
  const requests = useGroupCollection<PendingRequest>(
    canAnswerRequests(membership?.role) ? groupId : null,
    'joinRequests',
    null,
    where('status', '==', 'pending'),
    orderBy('createdAt')
  );

  return (
    <GroupContext.Provider
      value={{ groupId, groupName, members, items, memories, activity, requests }}
    >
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
