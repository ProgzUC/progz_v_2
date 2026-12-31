import "../env.js";
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  TEST_PASSWORD,
  authHeader,
  createActiveUser,
  startTestApp,
  stopTestApp,
} from "../setup.js";
import { runAutoStartSessions } from "../../jobs/notificationJobs.js";
import ClassSession from "../../models/ClassSession.js";

let app;

async function login(email, password = TEST_PASSWORD) {
  const response = await request(app).post("/api/auth/login").send({ email, password });
  assert.equal(response.status, 200, response.body.msg || response.body.message);
  return response.body.accessToken;
}

function kolkataHmOffset(minutesAgo) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(Date.now() - minutesAgo * 60 * 1000));
  const map = {};
  for (const part of parts) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    weekday: map.weekday,
    startTime: `${map.hour}:${map.minute}`,
  };
}

before(async () => {
  app = await startTestApp();
});

after(async () => {
  await stopTestApp();
});

test("cron does not auto-start class; student waits until the trainer starts", async () => {
  const trainer = await createActiveUser({
    email: "auto-trainer@progz.test",
    role: "trainer",
    name: "Auto Trainer",
  });
  const student = await createActiveUser({
    email: "auto-student@progz.test",
    role: "student",
    name: "Auto Student",
  });
  const trainerToken = await login("auto-trainer@progz.test");
  const studentToken = await login("auto-student@progz.test");

  const course = await request(app)
    .post("/api/courses")
    .set(authHeader(trainerToken))
    .send({
      courseName: "Auto Attendance Course",
      courseDuration: 10,
      courseDurationMonths: 1,
      modules: [{ title: "M1", sections: [{ sectionName: "S1" }] }],
    });
  assert.equal(course.status, 201);

  const { weekday, startTime } = kolkataHmOffset(5);

  const batch = await request(app)
    .post("/api/batches")
    .set(authHeader(trainerToken))
    .send({
      name: "Auto Attend Batch",
      course: course.body._id,
      trainers: [{ trainer: trainer._id, isCurrent: true }],
      classTiming: { startTime, endTime: "23:59", timezone: "Asia/Kolkata" },
      daysOfWeek: [weekday],
      meetLink: "https://meet.example.test/auto",
      status: "active",
      students: [student._id],
    });
  assert.equal(batch.status, 201, JSON.stringify(batch.body));
  const batchId = batch.body._id || batch.body.batch?._id;

  // Ensure student is on roster even if create ignored students array
  await request(app)
    .post(`/api/batches/${batchId}/enroll`)
    .set(authHeader(trainerToken))
    .send({ studentId: String(student._id) });

  const result = await runAutoStartSessions();
  assert.equal(result.sessionsStarted, 0);

  const missing = await ClassSession.findOne({ batch: batchId, endTime: null });
  assert.equal(missing, null);

  const blocked = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(studentToken))
    .send({ batchId });
  assert.equal(blocked.status, 400);

  const started = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(trainerToken))
    .send({
      batchId,
      currentTopic: {
        courseId: course.body._id,
        moduleIndex: 0,
        sectionIndex: 0,
        topicTitle: "S1",
      },
    });
  assert.equal(started.status, 200, JSON.stringify(started.body));

  const session = await ClassSession.findOne({ batch: batchId, endTime: null });
  assert.ok(session);
  assert.ok(session.trainerJoinedAt);

  const joined = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(studentToken))
    .send({ batchId });
  assert.equal(joined.status, 200);
  assert.equal(joined.body.status, "Present");
  assert.equal(joined.body.meetLink, "https://meet.example.test/auto");
});
