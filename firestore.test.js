const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_uid_001";
const BOB_UID = "bob_uid_002";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

function validProfile(uid, overrides = {}) {
  const now = new Date(Date.now() - 1000);
  return {
    userId: uid,
    phone: "9876543210",
    name: "Kiran Kumar",
    email: "kiran@example.com",
    authMethod: "FIREBASE_PHONE",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) {
    await testEnv.cleanup();
  }
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

test("Unauthenticated user cannot read, list, or write /users profiles or unknown paths", async () => {
  const anonDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(anonDb.collection("users").doc(ALICE_UID).get());
  await assertFails(anonDb.collection("users").get());
  await assertFails(anonDb.collection("users").doc(ALICE_UID).set(validProfile(ALICE_UID)));
  await assertFails(anonDb.collection("other_collection").doc("doc1").set({ hello: "world" }));
});

test("Authenticated owner can create, read, update allowed fields, and delete own profile", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const ref = aliceDb.collection("users").doc(ALICE_UID);

  // Create matching FirebaseAuthHelper.syncUserProfile exact keys
  await assertSucceeds(ref.set(validProfile(ALICE_UID)));

  // Get own document succeeds; listing all users is strictly denied
  await assertSucceeds(ref.get());
  await assertFails(aliceDb.collection("users").get());

  // Partial update matching FirebaseAuthHelper.syncUserProfile update payload
  await assertSucceeds(
    ref.update({
      phone: "9123456789",
      name: "Kiran Updated",
      email: "kiran.new@example.com",
      authMethod: "GOOGLE",
      updatedAt: new Date(Date.now() - 500),
    })
  );

  // Google Sign-In with empty phone string is permitted
  await assertSucceeds(
    ref.update({
      phone: "",
      name: "Kiran Google",
      email: "kiran@gmail.com",
      authMethod: "GOOGLE",
      updatedAt: new Date(Date.now() - 400),
    })
  );

  await assertSucceeds(ref.delete());
});

test("Cross-user isolation: Bob cannot read, create, update, or delete Alice's profile", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();

  await assertSucceeds(aliceDb.collection("users").doc(ALICE_UID).set(validProfile(ALICE_UID)));

  await assertFails(bobDb.collection("users").doc(ALICE_UID).get());
  await assertFails(bobDb.collection("users").doc(ALICE_UID).update({ name: "Hacked", updatedAt: new Date(Date.now() - 500) }));
  await assertFails(bobDb.collection("users").doc(ALICE_UID).delete());
  await assertFails(bobDb.collection("users").doc(ALICE_UID).set(validProfile(BOB_UID)));
});

test("Schema validation rejects tampered userId, extra fields, invalid phone, future timestamps, oversized strings, and immutable field mutation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const ref = aliceDb.collection("users").doc(ALICE_UID);

  // Wrong userId
  await assertFails(ref.set(validProfile(BOB_UID)));
  // Extra / privilege escalation field
  await assertFails(ref.set(validProfile(ALICE_UID, { role: "ADMIN" })));
  // Invalid phone format (doesn't start with 6-9 or wrong length)
  await assertFails(ref.set(validProfile(ALICE_UID, { phone: "1234567890" })));
  await assertFails(ref.set(validProfile(ALICE_UID, { phone: "98765" })));
  // Invalid authMethod
  await assertFails(ref.set(validProfile(ALICE_UID, { authMethod: "ANONYMOUS" })));
  // Tampered future timestamp
  await assertFails(ref.set(validProfile(ALICE_UID, { createdAt: new Date(Date.now() + 60_000) })));
  // Oversized name (> 100 chars)
  await assertFails(ref.set(validProfile(ALICE_UID, { name: "A".repeat(101) })));

  // Seed valid profile, then attempt to mutate immutable createdAt & userId
  await assertSucceeds(ref.set(validProfile(ALICE_UID)));
  await assertFails(ref.update({ createdAt: new Date(Date.now() - 5000), updatedAt: new Date(Date.now() - 500) }));
  await assertFails(ref.update({ userId: BOB_UID, updatedAt: new Date(Date.now() - 500) }));
});
