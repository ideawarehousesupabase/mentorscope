import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import { generateSalt, hashPassword, verifyPassword } from "@/lib/crypto";
import { db } from "@/lib/firebase";
import type { StoredUserRecord, User, UserRole } from "@/types";

const USERS_COLLECTION = "users";

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function toSafeUser(record: StoredUserRecord): User {
  const { passwordHash: _h, passwordSalt: _s, ...safeUser } = record;
  return safeUser;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const normalized = normalizeEmail(email);
  const usersRef = collection(db, USERS_COLLECTION);
  const q = query(usersRef, where("email", "==", normalized));
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    return null;
  }

  return toSafeUser(snapshot.docs[0].data() as StoredUserRecord);
}

export async function createUser(input: {
  fullName: string;
  email: string;
  role: UserRole;
  password: string;
}): Promise<User> {
  const normalizedEmail = normalizeEmail(input.email);
  const usersRef = collection(db, USERS_COLLECTION);
  const existingQ = query(usersRef, where("email", "==", normalizedEmail));
  const existingSnap = await getDocs(existingQ);

  if (!existingSnap.empty) {
    throw new Error("An account already exists with this email address.");
  }

  if (input.password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }

  const salt = generateSalt();
  const passwordHash = await hashPassword(input.password, salt);

  const newDocRef = doc(usersRef);
  const now = new Date().toISOString();

  const record: StoredUserRecord = {
    id: newDocRef.id,
    fullName: input.fullName.trim(),
    email: normalizedEmail,
    role: input.role,
    passwordSalt: salt,
    passwordHash,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(newDocRef, record);
  return toSafeUser(record);
}

export async function loginWithCredentials(input: {
  email: string;
  password: string;
}): Promise<User> {
  const normalizedEmail = normalizeEmail(input.email);
  const usersRef = collection(db, USERS_COLLECTION);
  const q = query(usersRef, where("email", "==", normalizedEmail));
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    throw new Error("Invalid email address or password.");
  }

  const docSnap = snapshot.docs[0];
  const record = docSnap.data() as StoredUserRecord;

  if (!record.passwordHash || !record.passwordSalt) {
    throw new Error(
      "This legacy account does not have a password configured. Please register a new account with a password."
    );
  }

  const valid = await verifyPassword(
    input.password,
    record.passwordHash,
    record.passwordSalt
  );
  if (!valid) {
    throw new Error("Invalid email address or password.");
  }

  const now = new Date().toISOString();
  await updateDoc(doc(db, USERS_COLLECTION, record.id), {
    lastLoginAt: now,
  });

  return toSafeUser({ ...record, lastLoginAt: now });
}

export async function updateUser(
  userId: string,
  updates: {
    fullName?: string;
    role?: UserRole;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<User> {
  const userRef = doc(db, USERS_COLLECTION, userId);
  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    throw new Error("User account record could not be found in Firestore.");
  }

  const existing = snap.data() as StoredUserRecord;
  const now = new Date().toISOString();
  const payload: Partial<StoredUserRecord> = {
    updatedAt: now,
  };

  if (updates.fullName !== undefined) {
    const trimmed = updates.fullName.trim();
    if (!trimmed) throw new Error("Full name cannot be empty.");
    payload.fullName = trimmed;
  }

  if (updates.role !== undefined) {
    payload.role = updates.role;
  }

  if (updates.newPassword !== undefined && updates.newPassword.length > 0) {
    if (updates.newPassword.length < 8) {
      throw new Error("New password must be at least 8 characters long.");
    }
    if (existing.passwordHash && existing.passwordSalt) {
      if (!updates.currentPassword) {
        throw new Error(
          "Please enter your current password to set a new password."
        );
      }
      const matches = await verifyPassword(
        updates.currentPassword,
        existing.passwordHash,
        existing.passwordSalt
      );
      if (!matches) {
        throw new Error("Current password is incorrect.");
      }
    }
    const newSalt = generateSalt();
    payload.passwordSalt = newSalt;
    payload.passwordHash = await hashPassword(updates.newPassword, newSalt);
  }

  await updateDoc(userRef, payload);
  const updatedSnap = await getDoc(userRef);
  if (!updatedSnap.exists()) {
    throw new Error("Updated account profile could not be retrieved.");
  }
  return toSafeUser(updatedSnap.data() as StoredUserRecord);
}

export async function deleteUser(userId: string): Promise<void> {
  const userRef = doc(db, USERS_COLLECTION, userId);
  await deleteDoc(userRef);
}
