import React, { createContext, useContext, useState } from "react";
import type { User, UserRole } from "@/types";
import { deleteUser, updateUser } from "@/services/userService";

interface UserContextValue {
  currentUser: User | null;
  setCurrentUser: (user: User | null) => void;
  updateCurrentUser: (updates: {
    fullName?: string;
    role?: UserRole;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<User>;
  deleteCurrentUser: () => Promise<void>;
  logout: () => void;
}

const DemoUserContext = createContext<UserContextValue | undefined>(undefined);

const STORAGE_KEY = "mentorscope_auth_user";

export function DemoUserProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUserState] = useState<User | null>(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as User) : null;
    } catch {
      return null;
    }
  });

  const setCurrentUser = (user: User | null) => {
    setCurrentUserState(user);
    try {
      if (user) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user));
      } else {
        sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore sessionStorage restrictions
    }
  };

  const updateCurrentUser = async (updates: {
    fullName?: string;
    role?: UserRole;
    currentPassword?: string;
    newPassword?: string;
  }) => {
    if (!currentUser) {
      throw new Error("No authenticated user session found.");
    }
    const updated = await updateUser(currentUser.id, updates);
    setCurrentUser(updated);
    return updated;
  };

  const deleteCurrentUser = async () => {
    if (!currentUser) {
      throw new Error("No authenticated user session found.");
    }
    await deleteUser(currentUser.id);
    setCurrentUser(null);
  };

  const logout = () => {
    setCurrentUser(null);
  };

  return (
    <DemoUserContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        updateCurrentUser,
        deleteCurrentUser,
        logout,
      }}
    >
      {children}
    </DemoUserContext.Provider>
  );
}

export function useDemoUser() {
  const ctx = useContext(DemoUserContext);
  if (!ctx) {
    throw new Error("useDemoUser must be used within DemoUserProvider");
  }
  return ctx;
}
