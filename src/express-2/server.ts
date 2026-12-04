import express, { RequestHandler } from "express";

const PORT = 3445;
const TOKEN = "secret-token";

const logRequests: RequestHandler = (request, response, next) => {
  const startedAt = Date.now();

  response.on("finish", () => {
    const timestamp = new Date().toISOString().slice(0, 19);
    const duration = Date.now() - startedAt;
    console.log(
      `[${timestamp}] ${request.method} ${request.path} - ${response.statusCode} - ${duration}ms`,
    );
  });

  next();
};

const authorize: RequestHandler = (request, response, next) => {
  if (request.get("Authorization") !== `Bearer ${TOKEN}`) {
    response.status(401).json({ error: "Unauthorized" });
    return;
  }

  next();
};

const validateUser: RequestHandler = (request, response, next) => {
  const { name, age, email } = request.body ?? {};

  if (typeof name !== "string" || name.trim().length < 2) {
    response.status(400).json({ error: "name must contain at least 2 characters" });
    return;
  }

  if (typeof age !== "number" || !Number.isFinite(age) || age < 0 || age > 120) {
    response.status(400).json({ error: "age must be a number from 0 to 120" });
    return;
  }

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    response.status(400).json({ error: "email must be valid" });
    return;
  }

  next();
};

export function createApp() {
  const app = express();

  app.use(logRequests);
  app.use(express.json());

  app.get("/api/data", authorize, (_request, response) => {
    response.json({ data: "Protected data" });
  });

  app.post("/api/users", authorize, validateUser, (request, response) => {
    const { name, age, email } = request.body;
    response.status(201).json({ name: name.trim(), age, email });
  });

  app.get("/public/info", (_request, response) => {
    response.json({ info: "Public information" });
  });

  return app;
}

if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`Express middleware server listening on port ${PORT}`);
  });
}
