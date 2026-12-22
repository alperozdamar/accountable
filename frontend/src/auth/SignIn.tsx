import { useState, type FormEvent } from "react";
import { Field } from "../forms/Field";
import { useAuth, type SignInResult } from "./AuthProvider";

const FAILURES: Record<Exclude<SignInResult, "signed-in">, string> = {
  "wrong-credentials": "That email or password is not right",
  unreachable: "Can't reach the sign-in service. Try again in a moment.",
};

export function SignIn() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    const result = await signIn(email, password);
    setBusy(false);
    if (result === "signed-in") return;
    setFailure(FAILURES[result]);
    setPassword("");
  }

  return (
    <main className="signin">
      <form className="signin-panel" onSubmit={(e) => void submit(e)}>
        <h1>Accountable</h1>
        <p className="tagline">Sales, kept honest</p>
        <Field label="Email">
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </Field>
        <Field label="Password">
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </Field>
        <p className="signin-error" role="alert">
          {failure}
        </p>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Sign in
        </button>
      </form>
    </main>
  );
}
