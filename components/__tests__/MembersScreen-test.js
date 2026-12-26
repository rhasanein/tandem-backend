import { act, create } from 'react-test-renderer';
import MembersScreen from '@/app/tabs/profile/members';
import * as api from '@/lib/api';

let mockRole;
const mockMembers = [
  { id: 'olivia', firstName: 'Olivia', role: 'owner' },
  { id: 'adam', firstName: 'Adam', role: 'admin' },
  { id: 'mia', firstName: 'Mia', role: 'member' },
];
const mockRequests = [{ id: 'nora', firstName: 'Nora' }];
const mockUids = { owner: 'olivia', admin: 'adam', member: 'mia' };

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));
jest.mock('@/context/SessionContext', () => ({
  useSession: () => ({ user: { uid: mockUids[mockRole] }, membership: { role: mockRole } }),
}));
jest.mock('@/context/GroupContext', () => ({
  useGroup: () => ({ groupId: 'g1', members: mockMembers, requests: mockRequests }),
}));
jest.mock('@/lib/api', () => ({
  answerJoinRequest: jest.fn(async () => ({})),
  listInvites: jest.fn(async () => ({ invites: [] })),
  removeMember: jest.fn(async () => ({})),
}));

let screen;
async function open(role) {
  mockRole = role;
  await act(async () => {
    screen = create(<MembersScreen />);
  });
}
afterEach(() => {
  act(() => screen.unmount());
  jest.clearAllMocks();
});

const labels = () =>
  screen.root
    .findAll((n) => typeof n.type !== 'string' && !!n.props.onPress && !!n.props.accessibilityLabel)
    .map((n) => n.props.accessibilityLabel)
    .filter((label) => label.includes(':'));
const press = async (label) => {
  const [button] = screen.root.findAll(
    (n) => !!n.props.onPress && n.props.accessibilityLabel === label
  );
  await act(async () => button.props.onPress());
};
const confirm = async () => {
  const modal = screen.root.find((n) => !!n.props.onConfirm);
  await act(async () => modal.props.onConfirm());
};
const text = () => JSON.stringify(screen.toJSON());

describe('MembersScreen', () => {
  it('gives admins only the buttons that would work', async () => {
    await open('admin');
    expect([...new Set(labels())]).toEqual(['Decline: Nora', 'Let in: Nora', 'Remove: Mia']);
    expect(text()).toContain('Invite codes');
    expect(text()).toContain('Leave group');
  });

  it('gives members no controls or invite codes', async () => {
    await open('member');
    expect(labels()).toEqual([]);
    expect(text()).not.toContain('Invite codes');
    expect(api.listInvites).not.toHaveBeenCalled();
  });

  it('tells the owner to hand over the group instead of leaving', async () => {
    await open('owner');
    expect(text()).toContain('make someone else the owner first');
    expect(text()).not.toContain('Leave group');
  });

  it('lets someone in with one tap, but asks before declining', async () => {
    await open('admin');
    await press('Let in: Nora');
    expect(api.answerJoinRequest).toHaveBeenCalledWith({
      groupId: 'g1',
      uid: 'nora',
      accept: true,
    });

    api.answerJoinRequest.mockClear();
    await press('Decline: Nora');
    expect(api.answerJoinRequest).not.toHaveBeenCalled();
    await confirm();
    expect(api.answerJoinRequest).toHaveBeenCalledWith({
      groupId: 'g1',
      uid: 'nora',
      accept: false,
    });
  });

  it('says so when another admin answered first', async () => {
    api.answerJoinRequest.mockRejectedValueOnce({
      code: 'functions/failed-precondition',
      message: 'Adam already declined Nora.',
    });
    await open('owner');
    await press('Let in: Nora');
    expect(text()).toContain('Adam already declined Nora.');
  });

  it('asks before removing someone', async () => {
    await open('owner');
    await press('Remove: Mia');
    expect(api.removeMember).not.toHaveBeenCalled();

    await confirm();
    expect(api.removeMember).toHaveBeenCalledWith({ groupId: 'g1', uid: 'mia' });
  });
});
