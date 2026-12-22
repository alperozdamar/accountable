import { SearchBox } from "./SearchBox";
import { UserMenu } from "./UserMenu";

/** Across the top of every signed-in page: search on the left, the user menu on the right (R67, R72). */
export function TopBar() {
  return (
    <header className="top-bar">
      <SearchBox />
      <UserMenu />
    </header>
  );
}
