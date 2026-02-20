import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // put application routes here
  // prefix all routes with /api

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

  app.get("/api/firebase-status", async (_req, res) => {
    try {
      // Try to read the users collection to see if we have access (or just check if app is init)
      const test = await storage.getUserByUsername("test");
      res.json({ status: "connected", message: "Firebase Admin SDK initialized successfully", testResult: test });
    } catch (error: any) {
      res.status(500).json({ status: "error", message: error.message });
    }
  });

  app.get("/api/metrics/accuracy", (_req, res) => {
    res.json({
      overall_accuracy: "92%",
      accuracy_delta: "+2.1%",
      shot_accuracy: {
        smash: "88%",
        drop: "85%",
        net: "90%",
        clear: "92%",
        drive: "91%"
      },
      positional_accuracy: {
        forehand_efficiency: "94%",
        backhand_defense: "78%"
      },
      confusion_matrix_summary: {
        strongest_class: "Clear (92%)",
        weakest_class: "Drop (85%)",
        common_error: "Drop classified as Net (8%)"
      }
    });
  });

  return httpServer;
}
