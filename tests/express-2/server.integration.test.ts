import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { afterAll, beforeAll, expect, jest, test } from "@jest/globals";
import { createApp } from "../../src/express-2/server";

const token = "secret-token";
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createApp().listen(0, "127.0.0.1");
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.once("listening", resolve);
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
});

test("GET /public/info is accessible without authorization", async () => {
  const response = await fetch(`${baseUrl}/public/info`);

  expect(response.status).toBe(200);
  await expect(response.json()).resolves.toEqual({ info: "Public information" });
});

test("protected routes require the exact bearer token", async () => {
  const missingToken = await fetch(`${baseUrl}/api/data`);
  expect(missingToken.status).toBe(401);
  await expect(missingToken.json()).resolves.toEqual({ error: "Unauthorized" });

  const validToken = await fetch(`${baseUrl}/api/data`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(validToken.status).toBe(200);
  await expect(validToken.json()).resolves.toEqual({ data: "Protected data" });
});

test("POST /api/users validates and returns a user", async () => {
  const response = await fetch(`${baseUrl}/api/users`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ name: "Anna", age: 25, email: "anna@example.com" }),
  });

  expect(response.status).toBe(201);
  await expect(response.json()).resolves.toEqual({
    name: "Anna",
    age: 25,
    email: "anna@example.com",
  });
});

test("POST /api/users rejects invalid user fields", async () => {
  const invalidUsers = [
    { name: "A", age: 25, email: "anna@example.com" },
    { name: "Anna", age: 121, email: "anna@example.com" },
    { name: "Anna", age: -1, email: "anna@example.com" },
    { name: "Anna", age: 25, email: "invalid-email" },
  ];

  for (const user of invalidUsers) {
    const response = await fetch(`${baseUrl}/api/users`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(user),
    });
    expect(response.status).toBe(400);
    await response.json();
  }
});

test("logs each request with timestamp, method, path, status, and duration", async () => {
  const log = jest.spyOn(console, "log").mockImplementation(() => undefined);

  await fetch(`${baseUrl}/public/info`);

  expect(log).toHaveBeenCalledWith(
    expect.stringMatching(/^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\] GET \/public\/info - 200 - \d+ms$/),
  );
  log.mockRestore();
});
