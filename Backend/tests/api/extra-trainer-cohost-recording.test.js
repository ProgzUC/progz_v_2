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
import Batch from "../../models/Batch.js";
import Course from "../../models/Course.js";
import ClassSession from "../../models/ClassSession.js";
import { attachSessionRecordingToTopic } from "../../services/googleMeet/attachRecording.js";

let app;

async function login(email, password = TEST_PASSWORD) {
  const response = await request(app).post("/api/auth/login").send({ email, password });
  assert.equal(response.status, 200, response.body.msg || response.body.message);
  return response.body.accessToken;
}

before(async () => {
  app = await startTestApp();
});

after(async () => {
  await stopTestApp();
});

test("admin-added batch trainers can control the live class and save the recording to the taught topic", async () => {
  const admin = await createActiveUser({ email: "admin-cohost@progz.test", role: "admin", name: "Admin" });
  const trainerA = await createActiveUser({ email: "trainer-a@progz.test", role: "trainer", name: "Trainer A" });
  const trainerB = await createActiveUser({ email: "trainer-b@progz.test", role: "trainer", name: "Trainer B" });
  const trainerC = await createActiveUser({ email: "trainer-c@progz.test", role: "trainer", name: "Trainer C" });
  const outsider = await createActiveUser({ email: "trainer-out@progz.test", role: "trainer", name: "Outsider" });
  const student = await createActiveUser({ email: "student-cohost@progz.test", role: "student", name: "Student" });

  const adminToken = await login(admin.email);
  const trainerAToken = await login(trainerA.email);
  const trainerBToken = await login(trainerB.email);
  const outsiderToken = await login(outsider.email);

  const course = await request(app)
    .post("/api/courses")
    .set(authHeader(adminToken))
    .send({
      courseName: "Cohost Recording Course",
      courseDuration: 20,
      courseDurationMonths: 2,
      modules: [{ title: "Basics", sections: [{ sectionName: "Hello Java" }] }],
    });
  assert.equal(course.status, 201, JSON.stringify(course.body));
  const courseId = course.body._id;

  const created = await request(app)
    .post("/api/batches")
    .set(authHeader(adminToken))
    .send({
      name: "Cohost Morning",
      course: courseId,
      trainers: [{ trainer: trainerA._id, isCurrent: true }],
      students: [student._id],
      classTiming: { startTime: "10:00", endTime: "11:00" },
      daysOfWeek: ["Monday"],
      meetLink: "https://meet.google.com/abc-defg-hij",
      status: "active",
    });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const batchId = created.body._id || created.body.batch?._id;
  assert.ok(batchId);

  const updated = await request(app)
    .put(`/api/batches/${batchId}`)
    .set(authHeader(adminToken))
    .send({
      trainers: [
        { trainer: trainerA._id, isCurrent: true },
        { trainer: trainerB._id, isCurrent: true },
      ],
    });
  assert.equal(updated.status, 200, JSON.stringify(updated.body));
  const afterEdit = await Batch.findById(batchId).lean();
  const trainerIdsAfterEdit = (afterEdit.trainers || []).map((row) => String(row.trainer));
  assert.ok(trainerIdsAfterEdit.includes(String(trainerB._id)), "Edit batch should keep the newly added trainer");

  const managed = await request(app)
    .post(`/api/batches/${batchId}/trainers`)
    .set(authHeader(adminToken))
    .send({
      trainers: [
        { trainer: trainerA._id, isCurrent: true },
        { trainer: trainerB._id, isCurrent: true },
        { trainer: trainerC._id, isCurrent: true },
      ],
    });
  assert.equal(managed.status, 200, JSON.stringify(managed.body));
  assert.ok(managed.body.cohosts, "trainer add should attempt Meet co-host sync");
  const afterManage = await Batch.findById(batchId).lean();
  const trainerIdsAfterManage = (afterManage.trainers || []).map((row) => String(row.trainer));
  assert.ok(trainerIdsAfterManage.includes(String(trainerC._id)));

  const studentToken = await login(student.email);
  const earlyJoin = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(studentToken))
    .send({ batchId });
  assert.equal(earlyJoin.status, 400);

  const started = await request(app)
    .post("/api/class-session/start")
    .set(authHeader(trainerAToken))
    .send({ batchId });
  assert.equal(started.status, 201, JSON.stringify(started.body));
  const sessionId = started.body._id;
  assert.ok(sessionId);

  const joined = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(studentToken))
    .send({ batchId });
  assert.equal(joined.status, 200, JSON.stringify(joined.body));

  const outsiderTopic = await request(app)
    .patch(`/api/class-session/${sessionId}/topic`)
    .set(authHeader(outsiderToken))
    .send({
      currentTopic: {
        courseId,
        moduleIndex: 0,
        sectionIndex: 0,
        topicTitle: "Hello Java",
      },
    });
  assert.equal(outsiderTopic.status, 403);

  const topic = await request(app)
    .patch(`/api/class-session/${sessionId}/topic`)
    .set(authHeader(trainerBToken))
    .send({
      currentTopic: {
        courseId,
        moduleIndex: 0,
        sectionIndex: 0,
        topicTitle: "Hello Java",
      },
    });
  assert.equal(topic.status, 200, JSON.stringify(topic.body));
  assert.equal(topic.body.currentTopic.topicTitle, "Hello Java");

  const attendance = await request(app)
    .patch(`/api/class-session/${sessionId}/attendance`)
    .set(authHeader(trainerBToken))
    .send({
      attendance: [{ studentId: student._id, status: "Present" }],
    });
  assert.equal(attendance.status, 200, JSON.stringify(attendance.body));

  const ended = await request(app)
    .patch(`/api/class-session/${sessionId}/end`)
    .set(authHeader(trainerBToken))
    .send({ notes: "" });
  assert.equal(ended.status, 200, JSON.stringify(ended.body));
  assert.ok(ended.body.durationMinutes >= 1);

  const afterEnd = await request(app)
    .post("/api/class-session/join")
    .set(authHeader(studentToken))
    .send({ batchId });
  assert.equal(afterEnd.status, 400);

  const session = await ClassSession.findById(sessionId);
  session.meetRecordingUrl = "https://drive.google.com/file/d/recording123/view";
  await session.save();
  const attached = await attachSessionRecordingToTopic(session);
  assert.equal(attached.attached, true, JSON.stringify(attached));
  assert.equal(attached.moduleIndex, 0);
  assert.equal(attached.sectionIndex, 0);

  const savedCourse = await Course.findById(courseId);
  const refs = savedCourse.modules[0].sections[0].videoReferences || [];
  assert.ok(
    refs.some((url) => String(url).includes("recording123")),
    "recording should be saved on the taught topic"
  );
});
