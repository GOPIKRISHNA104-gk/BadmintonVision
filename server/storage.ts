import { type User, type InsertUser } from "@shared/schema";
import { randomUUID } from "crypto";
import { db } from "./firebase"; // Import the initialized firebase db

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;

  constructor() {
    this.users = new Map();
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }
}

export class FirebaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const doc = await db.collection("users").doc(id).get();
    if (!doc.exists) return undefined;
    return doc.data() as User;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const snapshot = await db
      .collection("users")
      .where("username", "==", username)
      .limit(1)
      .get();
    if (snapshot.empty) return undefined;
    return snapshot.docs[0].data() as User;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Generate an ID or let Firestore do it. 
    // The schema says ID is a string.
    const id = randomUUID();
    const user: User = { ...insertUser, id };

    // We store the user with the generated ID as the document ID for easy retrieval
    await db.collection("users").doc(id).set(user);
    return user;
  }
}

// Default to FirebaseStorage, but fallback to MemStorage if needed or desired.
// For now, we return FirebaseStorage as the requested implementation.
export const storage = new FirebaseStorage();

