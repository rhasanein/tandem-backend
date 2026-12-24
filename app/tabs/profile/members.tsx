import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import ConfirmModal, { Confirmation } from '@/components/ConfirmModal';
import ErrorText from '@/components/ErrorText';
import { useSubmit } from '@/components/useSubmit';
import Colors from '@/constants/Colors';
import { Member, PendingRequest, useGroup } from '@/context/GroupContext';
import { useSession } from '@/context/SessionContext';
import {
  answerJoinRequest,
  createInvite,
  Invite,
  leaveGroup,
  listInvites,
  removeMember,
  revokeInvite,
  setMemberRole,
  transferOwnership,
} from '@/lib/api';
import { canAnswerRequests, canInvite, memberActions } from '@/lib/roles';

export default function MembersScreen() {
  const router = useRouter();
  const { user, membership } = useSession();
  const { groupId, members } = useGroup();
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const confirming = useSubmit();

  if (!membership || !groupId) return null;
  const myRole = membership.role;

  const confirm = () =>
    confirming.submit(async () => {
      await confirmation?.run();
      setConfirmation(null);
    });

  const actionsFor = ({ id: uid, firstName, role }: Member) => {
    if (uid === user?.uid) return [];
    const can = memberActions(myRole, role);
    const actions: (Confirmation & { label: string })[] = [];
    if (can.makeAdmin) {
      actions.push({
        label: 'Make admin',
        message: `Make ${firstName} an admin? They can invite people, let them in and remove members.`,
        button: 'Make admin',
        run: () => setMemberRole({ groupId, uid, role: 'admin' }),
      });
    }
    if (can.makeMember) {
      actions.push({
        label: 'Remove as admin',
        message: `Remove ${firstName} as an admin? The invite codes they made will stop working.`,
        button: 'Remove as admin',
        run: () => setMemberRole({ groupId, uid, role: 'member' }),
      });
    }
    if (can.makeOwner) {
      actions.push({
        label: 'Make owner',
        message: `Make ${firstName} the owner? You'll become an admin, and only they can change it back.`,
        button: 'Make owner',
        run: () => transferOwnership({ groupId, uid }),
      });
    }
    if (can.remove) {
      actions.push({
        label: 'Remove',
        message: `Remove ${firstName} from the group? They'll need a new invite to come back.`,
        button: 'Remove',
        run: () => removeMember({ groupId, uid }),
      });
    }
    return actions;
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity
        onPress={() => router.back()}
        style={styles.back}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <FontAwesome name="chevron-left" size={18} color="#6B6054" />
      </TouchableOpacity>
      <Text style={styles.title}>Group members</Text>

      {canAnswerRequests(myRole) && (
        <JoinRequests
          groupId={groupId}
          onDecline={({ id: uid, firstName }) =>
            setConfirmation({
              message: `Decline ${firstName}? They'll need a new invite to ask again.`,
              button: 'Decline',
              run: () => answerJoinRequest({ groupId, uid, accept: false }),
            })
          }
        />
      )}

      {members.map((member) => {
        const actions = actionsFor(member);
        return (
          <View key={member.id} style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.name}>
                {member.firstName}
                {member.id === user?.uid && ' (you)'}
              </Text>
              <Text style={styles.role}>{member.role}</Text>
            </View>
            {actions.length > 0 && (
              <View style={styles.actions}>
                {actions.map((action) => (
                  <TouchableOpacity
                    key={action.label}
                    style={styles.action}
                    onPress={() => setConfirmation(action)}
                    accessibilityRole="button"
                    accessibilityLabel={`${action.label}: ${member.firstName}`}
                  >
                    <Text style={styles.actionText}>{action.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        );
      })}

      {/* The key starts it over if they switch groups. */}
      {canInvite(myRole) && <InviteCodes key={groupId} groupId={groupId} />}

      {myRole === 'owner' ? (
        <Text style={styles.note}>
          {members.length > 1
            ? 'To leave the group, make someone else the owner first.'
            : "To leave the group, you'll need another member to hand it over to."}
        </Text>
      ) : (
        <TouchableOpacity
          style={styles.leave}
          onPress={() =>
            setConfirmation({
              message: "Leave the group? You'll need a new invite to come back.",
              button: 'Leave group',
              run: () => leaveGroup({ groupId }),
            })
          }
          accessibilityRole="button"
        >
          <Text style={styles.leaveText}>Leave group</Text>
        </TouchableOpacity>
      )}

      <ConfirmModal
        confirmation={confirmation}
        busy={confirming.busy}
        error={confirming.error}
        onConfirm={confirm}
        onClose={() => setConfirmation(null)}
      />
    </ScrollView>
  );
}

interface JoinRequestsProps {
  groupId: string;
  onDecline: (request: PendingRequest) => void;
}

function JoinRequests({ groupId, onDecline }: JoinRequestsProps) {
  const { requests } = useGroup();
  const { busy, error, submit } = useSubmit();

  const accept = (uid: string) =>
    submit(async () => {
      await answerJoinRequest({ groupId, uid, accept: true });
    });

  return (
    <View>
      {requests.map((request) => (
        <View key={request.id} style={styles.card}>
          <Text style={styles.name}>{request.firstName} wants to join</Text>
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.action}
              onPress={() => accept(request.id)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Let in: ${request.firstName}`}
            >
              <Text style={styles.actionText}>Let in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.action}
              onPress={() => onDecline(request)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Decline: ${request.firstName}`}
            >
              <Text style={styles.actionText}>Decline</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}
      {/* Stays up after the request is gone, to say who answered it first. */}
      <ErrorText>{error}</ErrorText>
    </View>
  );
}

function InviteCodes({ groupId }: { groupId: string }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const { busy, error, submit } = useSubmit();

  const load = useCallback(
    async () => setInvites((await listInvites({ groupId })).invites),
    [groupId]
  );
  useEffect(() => {
    submit(load);
    // Only when the screen opens. `submit` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const create = () =>
    submit(async () => {
      await createInvite({ groupId });
      await load();
    });
  const cancel = (code: string) =>
    submit(async () => {
      await revokeInvite({ groupId, code });
      await load();
    });

  return (
    <View>
      <Text style={styles.subtitle}>Invite codes</Text>
      {invites.map((invite) => (
        <View key={invite.code} style={[styles.card, styles.row]}>
          <View>
            <Text style={styles.code} selectable>
              {invite.code}
            </Text>
            <Text style={styles.meta}>
              By {invite.createdByName}, until {new Date(invite.expiresAt).toLocaleDateString()}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.action}
            onPress={() => cancel(invite.code)}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={`Cancel code ${invite.code}`}
          >
            <Text style={styles.actionText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ))}
      <ErrorText>{error}</ErrorText>
      <TouchableOpacity
        style={styles.newCode}
        onPress={create}
        disabled={busy}
        accessibilityRole="button"
      >
        <Text style={styles.actionText}>{busy ? 'One moment...' : 'New code'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.light.background,
  },
  content: {
    padding: 24,
    paddingTop: 48,
  },
  back: {
    alignSelf: 'flex-start',
    padding: 8,
    marginLeft: -8,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#222',
    marginBottom: 16,
  },
  subtitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#222',
    marginTop: 16,
    marginBottom: 12,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
    flexShrink: 1,
  },
  role: {
    fontSize: 14,
    color: '#6B6054',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  action: {
    backgroundColor: '#FFEFE8',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B6054',
  },
  code: {
    fontSize: 16,
    fontWeight: '700',
    color: '#222',
    letterSpacing: 1,
  },
  meta: {
    fontSize: 13,
    color: '#6B6054',
    marginTop: 2,
  },
  newCode: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5DED8',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  note: {
    fontSize: 14,
    color: '#6B6054',
    marginTop: 32,
    textAlign: 'center',
  },
  leave: {
    alignSelf: 'center',
    marginTop: 32,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  leaveText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#C0392B',
  },
});
