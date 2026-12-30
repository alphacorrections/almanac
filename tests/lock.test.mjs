// The journal's lock: what opens it, what doesn't, and that a page can't be read or swapped without the key.
import test from "node:test";
import assert from "node:assert/strict";
import { changePass, cleanCode, freshCode, makeLock, openLock, seal, unseal } from "../src/lock.js";

test("the passphrase or the recovery code opens it, and nothing else does", async () => {
  const { data, key, code } = await makeLock("plum cake at midnight");
  assert.match(code, /^([0-9A-HJKMNP-TV-Z]{4}-){4}[0-9A-HJKMNP-TV-Z]{4}$/);
  assert.ok(!JSON.stringify(data).includes("plum") && !JSON.stringify(data).includes(cleanCode(code)), "the lock doesn't hold the passphrase or the code");
  const page = { day: "2026-12-29", text: "Only for me.", good: ["one", "", ""] }, locked = await seal(key, "page-1", page);
  assert.ok(!JSON.stringify(locked).includes("Only for me"));
  assert.equal(await openLock(data, "plum cake at noon"), null);
  assert.equal(await openLock(data, ""), null);
  assert.deepEqual(await unseal(await openLock(data, "plum cake at midnight"), "page-1", locked), page);
  assert.deepEqual(await unseal(await openLock(data, code.toLowerCase().replace(/-/g, " ")), "page-1", locked), page, "the code works typed in lowercase with spaces");
  assert.deepEqual(await unseal(await openLock(data, code.replace(/0/g, "O").replace(/1/g, "l")), "page-1", locked), page, "and with O for 0 or l for 1");
  await assert.rejects(unseal(key, "page-2", locked), "a page can't be passed off as another page");
  await assert.rejects(unseal(key, "page-1", { ...locked, c: locked.c.slice(0, -4) + (locked.c.endsWith("AAA=") ? "BBB=" : "AAA=") }), "a changed page won't open");
  const other = await makeLock("plum cake at midnight");
  await assert.rejects(unseal(other.key, "page-1", locked), "the same passphrase on another journal is a different key");
  const again = await seal(key, "page-1", page);
  assert.notEqual(again.c, locked.c, "the same page never scrambles the same way twice");
});

test("changing the passphrase, and getting a new code", async () => {
  const { data, key, code } = await makeLock("first passphrase"), locked = await seal(key, "p", { text: "hello" });
  assert.equal(await changePass(data, "wrong", "second passphrase"), null);
  const next = await changePass(data, "first passphrase", "second passphrase");
  assert.equal(await openLock(next, "first passphrase"), null, "the old passphrase stops working");
  assert.deepEqual(await unseal(await openLock(next, "second passphrase"), "p", locked), { text: "hello" }, "old pages open with the new one");
  assert.ok(await openLock(next, code), "the recovery code still works");
  const viaCode = await changePass(next, code, "third passphrase");
  assert.ok(await openLock(viaCode, "third passphrase"), "the code can set a new passphrase when the old one is forgotten");
  const fresh = await freshCode(viaCode, "third passphrase");
  assert.notEqual(fresh.code, code);
  assert.equal(await openLock(fresh.data, code), null, "the old code stops working");
  assert.deepEqual(await unseal(await openLock(fresh.data, fresh.code), "p", locked), { text: "hello" });
});
