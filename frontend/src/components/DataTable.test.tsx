import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { columnHelper, DataTable } from "./DataTable";

interface Row {
  id: number;
  name: string;
  city: string;
  value: number;
}

const rows: Row[] = [
  { id: 1, name: "Northwind", city: "Boston", value: 300 },
  { id: 2, name: "acme", city: "Denver", value: 1200 },
  { id: 3, name: "Brightline", city: "Austin", value: 50 },
];

const col = columnHelper<Row>();
const columns = col.columns([
  col.accessor("name", { header: "Name" }),
  col.accessor("city", { header: "City" }),
  col.accessor("value", { header: "Value", meta: { numeric: true } }),
]);

function names() {
  const table = screen.getByRole("table", { name: "Things" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((r) => within(r).getAllByRole("cell")[0].textContent);
}

describe("DataTable", () => {
  it("search ignores case and matches any column", async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} label="Things" searchPlaceholder="Search things" />);
    const search = screen.getByRole("searchbox", { name: "Search things" });

    await user.type(search, "NORTH");
    expect(names()).toEqual(["Northwind"]);

    await user.clear(search);
    await user.type(search, "denv");
    expect(names()).toEqual(["acme"]);

    await user.clear(search);
    await user.type(search, "1200");
    expect(names()).toEqual(["acme"]);

    await user.clear(search);
    await user.type(search, "zzz");
    expect(screen.getByText("Nothing matches your search.")).toBeInTheDocument();
  });

  it("clicking a heading sorts, clicking again reverses", async () => {
    const user = userEvent.setup();
    render(<DataTable data={rows} columns={columns} label="Things" />);
    expect(names()).toEqual(["Northwind", "acme", "Brightline"]);

    const nameHeading = screen.getByRole("button", { name: /Name/ });
    await user.click(nameHeading);
    expect(names()).toEqual(["acme", "Brightline", "Northwind"]);
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "ascending");

    await user.click(nameHeading);
    expect(names()).toEqual(["Northwind", "Brightline", "acme"]);
    expect(screen.getByRole("columnheader", { name: /Name/ })).toHaveAttribute("aria-sort", "descending");

    await user.click(screen.getByRole("button", { name: /Value/ }));
    expect(names()).toEqual(["Brightline", "Northwind", "acme"]);
    await user.click(screen.getByRole("button", { name: /Value/ }));
    expect(names()).toEqual(["acme", "Northwind", "Brightline"]);
  });

  it("row click and row actions", async () => {
    const user = userEvent.setup();
    const opened: number[] = [];
    const edited: number[] = [];
    render(
      <DataTable
        data={rows}
        columns={columns}
        label="Things"
        onRowClick={(r) => opened.push(r.id)}
        rowActions={(r) => (
          <button type="button" onClick={() => edited.push(r.id)}>
            Edit {r.name}
          </button>
        )}
      />,
    );
    await user.click(screen.getByText("Brightline"));
    await user.click(screen.getByRole("button", { name: "Edit acme" }));
    expect(opened).toEqual([3]);
    expect(edited).toEqual([2]);
  });
});
