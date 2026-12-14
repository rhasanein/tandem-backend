import {Transaction} from "firebase-admin/firestore";
import {HttpsError} from "firebase-functions/v2/https";
import {db} from "./admin";

/**
 * Runs a Firestore transaction and turns lock contention into an error the
 * client can act on.
 *
 * When many requests race for the same documents (ten friends using one
 * invite at once), Firestore aborts some transactions so the others can
 * finish, and the SDK retries them. If a transaction still can't get its
 * locks after `maxAttempts`, Firestore gives up with ABORTED (gRPC code 10).
 * Without this wrapper that reaches the app as a vague "internal" error.
 * With it, the app gets `aborted` and knows a retry is safe, because the
 * transaction wrote nothing.
 * @param {function(Transaction): Promise<T>} fn The transaction body.
 * @return {Promise<T>} Whatever the body returns.
 */
export async function runTransaction<T>(
  fn: (tx: Transaction) => Promise<T>
): Promise<T> {
  try {
    return await db.runTransaction(fn, {maxAttempts: 10});
  } catch (err) {
    if ((err as {code?: unknown})?.code === 10) {
      throw new HttpsError(
        "aborted",
        "Lots of people are doing this right now. Please try again."
      );
    }
    throw err;
  }
}
