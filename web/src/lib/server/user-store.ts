import { mockUsers } from "../mock-data";
import type { Post, User } from "../types";
import { isReservedAdminEmail, isReservedAdminIdentity, isReservedAdminPost } from "../admin-identity";
import { toPublicUser } from "./data-store";
import { getDataStore } from "./storage";

export type PublicUser = User;

function sortUsers(users: User[]): User[] {
  return [...users].sort((a, b) => a.name.localeCompare(b.name));
}

function syncMockUser(user: User) {
  const idx = mockUsers.findIndex((u) => u.id === user.id);
  if (idx >= 0) mockUsers[idx] = { ...mockUsers[idx], ...user };
  else mockUsers.push({ ...user });
}

export async function listManagedUsers(): Promise<PublicUser[]> {
  try {
    const store = getDataStore();
    const users = (await store.users.list()).map((u) => toPublicUser(u));
    if (users.length > 0) {
      users.forEach(syncMockUser);
      return sortUsers(users);
    }
  } catch {
    // fall back to in-memory mock users
  }
  return sortUsers(mockUsers.map((u) => ({ ...u })));
}

export async function getManagedUserById(id: string): Promise<PublicUser | null> {
  try {
    const store = getDataStore();
    const found = await store.users.getById(id);
    if (found) {
      const user = toPublicUser(found);
      syncMockUser(user);
      return user;
    }
  } catch {
    // fall back
  }
  const local = mockUsers.find((u) => u.id === id);
  return local ? { ...local } : null;
}

export async function updateManagedUserPost(userId: string, post: Post): Promise<PublicUser | null> {
  try {
    const store = getDataStore();
    const updated = await store.users.update(userId, { post });
    if (updated) {
      const user = toPublicUser(updated);
      syncMockUser(user);
      return user;
    }
  } catch {
    // fall back to in-memory mutation for mock mode
  }

  const user = mockUsers.find((u) => u.id === userId);
  if (!user) return null;
  user.post = post;
  return { ...user };
}

export function assertNotReservedAdminTarget(user: Pick<User, "id" | "email" | "name">): string | null {
  if (isReservedAdminIdentity({ email: user.email, name: user.name }) || isReservedAdminEmail(user.email) || user.id === 'admin') {
    return "The admin account cannot be modified.";
  }
  return null;
}

export function assertAssignablePost(post: unknown): post is Post {
  return post === "student" || post === "student_lead" || post === "faculty_coordinator";
}

export function assertNotReservedAdminPost(post: unknown): string | null {
  if (isReservedAdminPost(post)) return "The admin post is reserved.";
  return null;
}