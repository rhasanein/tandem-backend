import {
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {doc, setDoc} from "firebase/firestore";
import {getBytes, getDownloadURL, ref, uploadBytes} from "firebase/storage";
import {afterAll, beforeAll, describe, it} from "vitest";
import {rulesEnv} from "./rulesEnv";

let env: RulesTestEnvironment;
const G = "storage-rules-group";
const IMG = new Uint8Array([1, 2, 3]);
const jpeg = {contentType: "image/jpeg"};

beforeAll(async () => {
  env = await rulesEnv();
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), `groups/${G}/members/bob`), {
      uid: "bob",
      role: "member",
    });
    // Every path below gets a slot, so each test fails for its own reason.
    for (const [file, uid] of [
      ["new.jpg", "bob"],
      ["doc.jpg", "bob"],
      ["big.jpg", "bob"],
      ["existing.jpg", "bob"],
      ["eve.jpg", "eve"],
      ["alices.jpg", "alice"],
    ]) {
      await setDoc(doc(ctx.firestore(), `groups/${G}/uploadSlots/${file}`), {
        uid,
      });
    }
    await uploadBytes(
      ref(ctx.storage(), `groups/${G}/uploads/bob/existing.jpg`),
      IMG,
      jpeg
    );
  });
});
afterAll(() => env.cleanup());

const storageAs = (uid: string) => env.authenticatedContext(uid).storage();
const upload = (uid: string, path: string, meta = jpeg, bytes = IMG) =>
  uploadBytes(ref(storageAs(uid), path), bytes, meta);

describe("storage rules", () => {
  it("a member can upload an image to their own folder", () =>
    assertSucceeds(upload("bob", `groups/${G}/uploads/bob/new.jpg`)));
  it("a member can't upload into someone else's folder", () =>
    assertFails(upload("bob", `groups/${G}/uploads/alice/new.jpg`)));
  it("an outsider can't upload", () =>
    assertFails(upload("eve", `groups/${G}/uploads/eve/eve.jpg`)));
  it("a photo needs a slot, and it has to be your own", async () => {
    await assertFails(upload("bob", `groups/${G}/uploads/bob/none.jpg`));
    await assertFails(upload("bob", `groups/${G}/uploads/bob/alices.jpg`));
  });
  it("non-images are rejected", () =>
    assertFails(
      upload("bob", `groups/${G}/uploads/bob/doc.jpg`, {
        contentType: "text/plain",
      })
    ));
  it("files over 10 MB are rejected", () =>
    assertFails(
      upload(
        "bob",
        `groups/${G}/uploads/bob/big.jpg`,
        jpeg,
        new Uint8Array(10 * 1024 * 1024 + 1)
      )
    ));
  it("uploaded photos can't be overwritten", () =>
    assertFails(upload("bob", `groups/${G}/uploads/bob/existing.jpg`)));
  it("even members can't read photos or make permanent links", async () => {
    const photo = ref(
      storageAs("bob"),
      `groups/${G}/uploads/bob/existing.jpg`
    );
    await assertFails(getBytes(photo));
    await assertFails(getDownloadURL(photo));
  });
  it("outsiders can't read photos", () =>
    assertFails(
      getBytes(ref(storageAs("eve"), `groups/${G}/uploads/bob/existing.jpg`))
    ));
  it("nothing outside groups/ is writable", () =>
    assertFails(upload("bob", "public/hello.jpg")));
});
