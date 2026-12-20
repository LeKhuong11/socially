import type { ReactNode } from "react";
import Navbar from "./navbar";
import Sidebar from "./sidebar";
import styles from "./social-shell.module.css";

export function SocialShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <Navbar />
      <div className={styles.layout}>
        <aside className={styles.sidebar}><Sidebar /></aside>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
