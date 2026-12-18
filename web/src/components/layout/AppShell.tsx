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
      <div className="container">
        <TopBar userName={userName} />
        <main>{children}</main>
      </div>
      <BottomTaskbar />
    </div>
  );
}
