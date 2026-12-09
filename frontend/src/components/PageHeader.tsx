import type { ReactNode } from "react";
import { useEffect } from "react";

interface Props {
  title: string;
  sub?: ReactNode;
  crumb?: ReactNode;
  children?: ReactNode;
}

export function PageHeader({ title, sub, crumb, children }: Props) {
  useEffect(() => {
    document.title = title === "Dashboard" ? "Accountable" : `${title} · Accountable`;
  }, [title]);
  return (
    <header className="page-head">
      <div>
        {crumb}
        <h1>{title}</h1>
        {sub ? <p className="sub">{sub}</p> : null}
      </div>
      {children ? <div className="actions">{children}</div> : null}
    </header>
  );
}
