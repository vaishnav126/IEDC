import type { ReactNode } from "react";
import { BottomTaskbar } from "./BottomTaskbar";
import { TopBar } from "./TopBar";

type AppShellProps = {
  children: ReactNode;
  userName?: string;
};

export function AppShell({ children, userName }: AppShellProps) {
  return (
    <div className="app-main">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <div className="container">
        <TopBar userName={userName} />
        <main id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
      <BottomTaskbar />
    </div>
  );
}
