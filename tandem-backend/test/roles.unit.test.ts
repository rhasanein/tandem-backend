import {describe, expect, it} from "vitest";
import {can, outranks, Permission, Role} from "../src/membership";

// Written by hand and not imported, so the test fails if the table changes
// by accident.
const EXPECTED: [Permission, Record<Role, boolean>][] = [
  ["content:write", {owner: true, admin: true, member: true}],
  ["invite:create", {owner: true, admin: true, member: false}],
  ["request:answer", {owner: true, admin: true, member: false}],
  ["member:remove", {owner: true, admin: true, member: false}],
  ["role:assign", {owner: true, admin: false, member: false}],
  ["ownership:transfer", {owner: true, admin: false, member: false}],
];
const ROLES: Role[] = ["owner", "admin", "member"];

describe("role policy", () => {
  it.each(EXPECTED)("%s is allowed for the right roles", (perm, expected) => {
    for (const role of ROLES) {
      expect(can(role, perm), `${role} ${perm}`).toBe(expected[role]);
    }
  });

  it("ranks owner above admin above member, and nobody above a peer", () => {
    expect(outranks("owner", "admin")).toBe(true);
    expect(outranks("admin", "member")).toBe(true);
    expect(outranks("member", "admin")).toBe(false);
    expect(outranks("admin", "owner")).toBe(false);
    for (const role of ROLES) expect(outranks(role, role)).toBe(false);
  });
});
