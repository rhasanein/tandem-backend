import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Avatar from '@/components/Avatar';
import BackButton from '@/components/BackButton';
import Button from '@/components/Button';
import ConfirmModal, { Confirmation } from '@/components/ConfirmModal';
import ErrorText from '@/components/ErrorText';
import Screen from '@/components/Screen';
import Text from '@/components/Text';
import { useSubmit } from '@/components/useSubmit';
import { colors, fonts } from '@/constants/theme';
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
import { personColor } from '@/lib/people';
import { canAnswerRequests, canInvite, memberActions } from '@/lib/roles';

export default function MembersScreen() {
  const { user, membership } = useSession();
  const { groupId, groupName, members } = useGroup();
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
    <Screen
      hero={
        <>
          <BackButton color={colors.surface} />
          <Text variant="hero" style={styles.groupName}>
            {groupName || 'Members'}
          </Text>
        </>
      }
    >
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

      <View style={styles.section}>
        <Text variant="heading">
          {members.length} {members.length === 1 ? 'person' : 'people'}
        </Text>
        {members.map((member) => {
          const actions = actionsFor(member);
          return (
            <View key={member.id} style={styles.card}>
              <View style={styles.row}>
                <Avatar name={member.firstName} color={personColor(members, member.id)} />
                <Text variant="strong" style={styles.fill}>
                  {member.firstName}
                  {member.id === user?.uid && ' (you)'}
                </Text>
                {member.role !== 'member' && (
                  <Text variant="meta">{member.role === 'owner' ? 'Owner' : 'Admin'}</Text>
                )}
              </View>
              {actions.length > 0 && (
                <View style={styles.actions}>
                  {actions.map((action) => (
                    <Button
                      key={action.label}
                      variant="small"
                      label={action.label}
                      accessibilityLabel={`${action.label}: ${member.firstName}`}
                      onPress={() => setConfirmation(action)}
                    />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>

      {/* The key starts it over if they switch groups. */}
      {canInvite(myRole) && <InviteCodes key={groupId} groupId={groupId} />}

      <View style={styles.section}>
        {myRole === 'owner' ? (
          <Text variant="meta">
            {members.length > 1
              ? 'To leave the group, make someone else the owner first.'
              : "To leave the group, you'll need another member to hand it over to."}
          </Text>
        ) : (
          <Button
            label="Leave group"
            variant="quiet"
            danger
            onPress={() =>
              setConfirmation({
                message: "Leave the group? You'll need a new invite to come back.",
                button: 'Leave group',
                run: () => leaveGroup({ groupId }),
              })
            }
          />
        )}
      </View>

      <ConfirmModal
        confirmation={confirmation}
        busy={confirming.busy}
        error={confirming.error}
        onConfirm={confirm}
        onClose={() => setConfirmation(null)}
      />
    </Screen>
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

  if (requests.length === 0 && !error) return null;
  return (
    <View style={styles.section}>
      {requests.length > 0 && <Text variant="heading">Waiting to join</Text>}
      {requests.map((request) => (
        <View key={request.id} style={styles.card}>
          <View style={styles.row}>
            <Avatar name={request.firstName} />
            <Text variant="strong" style={styles.fill}>
              {request.firstName}
            </Text>
            <Button
              variant="small"
              label="Decline"
              accessibilityLabel={`Decline: ${request.firstName}`}
              onPress={() => onDecline(request)}
              disabled={busy}
            />
            <Button
              variant="small"
              strong
              label="Let in"
              accessibilityLabel={`Let in: ${request.firstName}`}
              onPress={() => accept(request.id)}
              disabled={busy}
            />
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
    <View style={styles.section}>
      <Text variant="heading">Invite codes</Text>
      {invites.map((invite) => (
        <View key={invite.code} style={[styles.card, styles.row]}>
          <View style={styles.fill}>
            <Text style={styles.code} selectable>
              {invite.code}
            </Text>
            <Text variant="meta">
              From {invite.createdByName}, works until{' '}
              {new Date(invite.expiresAt).toLocaleDateString(undefined, {
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
          <Button
            variant="small"
            label="Cancel"
            accessibilityLabel={`Cancel code ${invite.code}`}
            onPress={() => cancel(invite.code)}
            disabled={busy}
          />
        </View>
      ))}
      <ErrorText>{error}</ErrorText>
      <Button
        label={busy ? 'One moment...' : 'New code'}
        variant="secondary"
        onPress={create}
        disabled={busy}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  groupName: { color: colors.surface },
  section: { marginBottom: 28, gap: 8 },
  card: { padding: 16, borderRadius: 18, backgroundColor: colors.surface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  fill: { flex: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  code: { fontFamily: fonts.title, fontSize: 19, lineHeight: 26, letterSpacing: 1.5 },
});
