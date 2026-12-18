import { Link } from "react-router";
import { ApiError } from "../api/client";
import { PageHeader } from "./PageHeader";

/** Loading and "not found" states for a record page. */
export function RecordStatus({
  error,
  noun,
  back,
}: {
  error: Error | null;
  noun: string;
  back: { to: string; label: string };
}) {
  if (!error) return <p className="loading">Loading</p>;
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <>
      <PageHeader title={missing ? `This ${noun} doesn't exist` : "Something went wrong"} />
      <section className="panel">
        <p>{missing ? `It may have been deleted.` : error.message}</p>
        <Link to={back.to} className="btn btn-plain">
          {back.label}
        </Link>
      </section>
    </>
  );
}
