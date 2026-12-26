"use client"

import type { User } from "@prisma/client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";
import { realtimeEvents, realtimeResyncEvent, type RealtimeEvent } from "@/lib/realtime-events";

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
    const router = useRouter();

    useEffect(() => { setUser(initialUser); }, [initialUser]);

    useEffect(() => {
        if (!realtimeEnabled || !userId) return;

        const socket = io({
            path: "/api/realtime",
            addTrailingSlash: false,
            transports: ["websocket"],
            autoConnect: false,
        });

        const events = Object.values(realtimeEvents);
        function notify(event: RealtimeEvent) {
            if (event === realtimeEvents.friendsChanged) router.refresh();
            window.dispatchEvent(new Event(event));
        }
        const listeners = events.map((event) => {
            const listener = () => {
                if (event === realtimeEvents.notificationCreated) notify(realtimeEvents.notificationsChanged);
                notify(event);
            };
            socket.on(event, listener);
            return { event, listener };
        });
        const synchronize = () => {
            notify(realtimeEvents.friendsChanged);
            notify(realtimeEvents.notificationsChanged);
            notify(realtimeEvents.chatChanged);
        };
        socket.on("connect", synchronize);
        socket.on(realtimeResyncEvent, synchronize);
        window.addEventListener("focus", synchronize);
        socket.connect();

        return () => {
            socket.off("connect", synchronize);
            socket.off(realtimeResyncEvent, synchronize);
            window.removeEventListener("focus", synchronize);
            for (const { event, listener } of listeners) socket.off(event, listener);
            socket.disconnect();
        };
    }, [realtimeEnabled, router, userId]);

    return <AppContext.Provider value={{ user, setUser }}>
        {children}
    </AppContext.Provider>
}

export function useAppContext() {
    const context = useContext(AppContext);
    if (!context) throw new Error("useAuth must be used within an AuthProvider");
    return context;
  }
