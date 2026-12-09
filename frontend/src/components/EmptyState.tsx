import type { ReactNode } from "react";

export function EmptyState({ message, action, small }: { message: string; action?: ReactNode; small?: boolean }) {
  return (
    <div className={small ? "empty small" : "empty"}>
      <p>{message}</p>
      {action}
    </div>
  );
}
