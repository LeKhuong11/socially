"use client"

import { User } from "@prisma/client";
import { createContext, useContext, useEffect, useState } from "react";

export type SessionUser = Pick<User, "id" | "email" | "username" | "fristName" | "lastName" | "bio" | "avatar" | "address" | "occupation" | "createdAt" | "updatedAt">;

interface AuthContextType {
    user: SessionUser | null;
    setUser: (user: SessionUser | null) => void;
}

const AppContext = createContext<AuthContextType | undefined>(undefined);

export function AppProvider({ children, initialUser }: { children: React.ReactNode; initialUser: SessionUser | null }) {
    const [user, setUser] = useState<SessionUser | null>(initialUser);

    useEffect(() => { setUser(initialUser); }, [initialUser]);

    return <AppContext.Provider value={{ user, setUser }}>
        {children}
    </AppContext.Provider>
}

export function useAppContext() {
    const context = useContext(AppContext);
    if (!context) throw new Error("useAuth must be used within an AuthProvider");
    return context;
  }