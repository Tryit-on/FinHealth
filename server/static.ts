import express, { type Express } from "express";
import fs from "fs";
import path from "path";
import { renderIndexHtml, siteOrigin } from "./seo";

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

export function serveStatic(app: Express) {
  const distPath = path.resolve(import.meta.dirname, "public");

  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  // index:false so "/" is rendered below with the canonical origin + JSON-LD injected
  app.use(express.static(distPath, { index: false }));

  const indexHtml = fs.readFileSync(path.resolve(distPath, "index.html"), "utf-8");

  // fall through to index.html if the file doesn't exist
  app.use("*", (req, res) => {
    res.status(200).set({ "Content-Type": "text/html" }).end(renderIndexHtml(indexHtml, siteOrigin(req)));
  });
}
