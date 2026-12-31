import "../env.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  TEST_PASSWORD,
  createActiveUser,
  startTestApp,
  stopTestApp,
} from "../setup.js";

let app;
const previousNodeEnv = process.env.NODE_ENV;

before(async () => {
  app = await startTestApp();
  process.env.NODE_ENV = "production";
});

after(async () => {
  process.env.NODE_ENV = previousNodeEnv || "test";
  await stopTestApp();
});

async function failLogin(email) {
  return request(app).post("/api/auth/login").send({
    email,
    password: "WrongPass1",
  });
}

test("locked login still succeeds with the correct password for admin, trainer, and student", async () => {
  const roles = ["admin", "trainer", "student"];

  for (const role of roles) {
    const email = `${role}-lock@progz.test`;
    await createActiveUser({ email, role, name: role });

    let lastFailure = null;
    for (let i = 0; i < 10; i += 1) {
      lastFailure = await failLogin(email);
    }
    assert.equal(lastFailure.status, 401, JSON.stringify(lastFailure.body));

    const locked = await failLogin(email);
    assert.equal(locked.status, 429, JSON.stringify(locked.body));
    assert.equal(locked.body.code, "LOGIN_RATE_LIMITED");

    const unlocked = await request(app).post("/api/auth/login").send({
      email,
      password: TEST_PASSWORD,
    });
    assert.equal(unlocked.status, 200, JSON.stringify(unlocked.body));
    assert.equal(unlocked.body.role, role);
  }
});
