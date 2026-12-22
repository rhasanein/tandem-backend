import { describe, expect, it } from '@jest/globals';
import { memberActions, Role } from '../roles';

const allowed = (mine: Role, theirs: Role) =>
  Object.entries(memberActions(mine, theirs))
    .filter(([, yes]) => yes)
    .map(([name]) => name);

describe('memberActions', () => {
  it('lets the owner do everything', () => {
    expect(allowed('owner', 'member')).toEqual(['makeAdmin', 'makeOwner', 'remove']);
    expect(allowed('owner', 'admin')).toEqual(['makeMember', 'makeOwner', 'remove']);
  });

  it('lets admins only remove members', () => {
    expect(allowed('admin', 'member')).toEqual(['remove']);
    expect(allowed('admin', 'admin')).toEqual([]);
    expect(allowed('admin', 'owner')).toEqual([]);
  });

  it('lets members do nothing', () => {
    expect(allowed('member', 'member')).toEqual([]);
    expect(allowed('member', 'owner')).toEqual([]);
  });
});
