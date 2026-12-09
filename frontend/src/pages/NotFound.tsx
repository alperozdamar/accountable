import { Link } from "react-router";
import { PageHeader } from "../components/PageHeader";

export function NotFound() {
  return (
    <>
      <PageHeader title="Page not found" />
      <section className="panel">
        <p>There's nothing at this address.</p>
        <Link to="/" className="btn btn-plain">
          Go to the dashboard
        </Link>
      </section>
    </>
  );
}
