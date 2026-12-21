"use client"

import { User } from "@prisma/client";
import { createContext, useContext, useEffect, useState } from "react";
import { io } from "socket.io-client";

export type SessionUser = Pick<User, "id" | "email" | "username" | "firstName" | "lastName" | "bio" | "avatarUrl" | "createdAt" | "updatedAt">;

interface AuthContextType {
    user: SessionUser | null;
    setUser: (user: SessionUser | null) => void;
}

const AppContext = createContext<AuthContextType | undefined>(undefined);

export function AppProvider({ children, initialUser, realtimeEnabled }: {
    children: React.ReactNode;
    initialUser: SessionUser | null;
    realtimeEnabled: boolean;
}) {
    const [user, setUser] = useState<SessionUser | null>(initialUser);
    const userId = user?.id;

    useEffect(() => { setUser(initialUser); }, [initialUser]);

    useEffect(() => {
        if (!realtimeEnabled || !userId) return;

        const socket = io({
            path: "/api/realtime",
            addTrailingSlash: false,
            transports: ["websocket"],
        });

        return () => {
            socket.disconnect();
        };
    }, [realtimeEnabled, userId]);

    return <AppContext.Provider value={{ user, setUser }}>
        {children}
    </AppContext.Provider>
}

export function useAppContext() {
    const context = useContext(AppContext);
    if (!context) throw new Error("useAuth must be used within an AuthProvider");
    return context;
  }
