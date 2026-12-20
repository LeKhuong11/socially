import Navbar from "@/components/layout/navbar";
import Sidebar from "@/components/layout/sidebar";
import styles from "@/components/layout/social-shell.module.css";

export default function MainLayout({ children }: { children: React.ReactNode }) {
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
