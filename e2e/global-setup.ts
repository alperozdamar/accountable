// Reseed the e2e database once before the run (each test file also reseeds).
import { reseed } from "./fixtures";

export default async function globalSetup() {
  await reseed();
}
