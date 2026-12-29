import type { IncomingMessage, ServerResponse } from "http";
import { createApp } from "./app";
import { serveStatic } from "./static";
import { sendInsightEmailsForAllUsers } from "./emailNotifier";

const ready = createApp().then(({ app }) => {
  // Replaces the node-cron timer, which cannot run in a serverless function
  app.get("/api/cron/insights", async (req, res) => {
    const secret = process.env.CRON_SECRET;
    if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    await sendInsightEmailsForAllUsers();
    res.json({ ok: true });
  });
  serveStatic(app);
  return app;
});

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  (await ready)(req as any, res as any);
}
