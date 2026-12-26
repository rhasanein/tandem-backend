import {Transaction} from "firebase-admin/firestore";
import {HttpsError} from "firebase-functions/v2/https";
import {db} from "./admin";

/**
 * How many of each thing one person can make per day. Normal use never gets
 * close. This is here so one account can't fill up the database or run up
 * the bill.
 */
export const DAILY_LIMITS = {
  groups: 5,
  invites: 20,
  items: 100,
  photos: 20,
} as const;

export type Limited = keyof typeof DAILY_LIMITS;

/**
 * Inside a transaction, counts one more thing against the caller's daily
 * limit, or throws if they've reached it.
 *
 * The count is saved in the same transaction as the thing itself, so it only
 * goes up if that was really made, and two requests at once can't both take
 * the last one. Days are in UTC, and the counts start over when the day
 * changes.
 *
 * Call this after the transaction's other reads and before its writes,
 * because Firestore doesn't allow reading after a write.
 * @param {Transaction} tx The running transaction.
 * @param {string} uid The caller.
 * @param {Limited} kind What they're making.
 */
export async function countTowardsLimit(
  tx: Transaction,
  uid: string,
  kind: Limited
): Promise<void> {
  const ref = db.doc(`usage/${uid}`);
  const day = new Date().toISOString().slice(0, 10);
  const usage = await tx.get(ref);
  const today = usage.get("day") === day ? usage.data() : {day};
  const used = (today?.[kind] as number | undefined) ?? 0;
  if (used >= DAILY_LIMITS[kind]) {
    throw new HttpsError(
      "resource-exhausted",
      `You can only add ${DAILY_LIMITS[kind]} ${kind} a day. ` +
        "Try again tomorrow."
    );
  }
  tx.set(ref, {...today, [kind]: used + 1});
}
