// Who added a record, from the email stored with it (R70). The seed's records have no user.
import { dateMedium } from "../lib/format";

const SEED_LABEL = "Sample data";

/** A row for a details panel: the email, and the date in the mono face. */
export function AddedByRow({ email, createdAt }: { email: string | null; createdAt: string }) {
  return (
    <div>
      <dt>Added by</dt>
      <dd>{email ?? SEED_LABEL}</dd>
      <dd className="num muted">{dateMedium(createdAt)}</dd>
    </div>
  );
}

/** Muted text for the end of a timeline entry's time line. */
export function AddedByInline({ email }: { email: string | null }) {
  return <span className="added-by">{email ?? SEED_LABEL}</span>;
}
