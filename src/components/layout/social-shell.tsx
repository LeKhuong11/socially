import type { ReactNode } from "react";
import Navbar from "./navbar";
import Sidebar from "./sidebar";
import styles from "./social-shell.module.css";

export function SocialShell({ children, preview = false }: { children: ReactNode; preview?: boolean }) {
  return (
    <div className={styles.shell}>
      <Navbar preview={preview} />
      <div className={styles.layout}>
        <aside className={styles.sidebar}><Sidebar preview={preview} /></aside>
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
