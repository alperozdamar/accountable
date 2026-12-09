// Reseed the e2e database once before the run (each test file also reseeds).
export default async function globalSetup() {
  const res = await fetch("http://127.0.0.1:8001/api/test/reset", { method: "POST" });
  if (!res.ok) throw new Error(`Reset failed: ${res.status}`);
}
