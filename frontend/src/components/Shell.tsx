import { Building2, DollarSign, Kanban, LayoutDashboard, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router";
import { TopBar } from "./TopBar";

const SECTIONS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2, end: false },
  { to: "/contacts", label: "Contacts", icon: Users, end: false },
  { to: "/deals", label: "Deals", icon: DollarSign, end: false },
  { to: "/pipeline", label: "Pipeline", icon: Kanban, end: false },
];

export function Shell() {
  return (
    <div className="app">
      <aside className="side">
        <div className="side-inner">
          <NavLink to="/" className="brand" aria-label="Accountable, go to the dashboard">
            <b>Accountable</b>
            <i>Sales, kept honest</i>
          </NavLink>
          <nav className="nav" aria-label="Sections">
            {SECTIONS.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}>
                <Icon aria-hidden="true" strokeWidth={1.8} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <div className="content">
        <TopBar />
        <main className="main">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
