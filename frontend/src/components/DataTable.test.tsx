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

  it("shows the empty state when there are no records at all", () => {
    render(<DataTable data={[]} columns={columns} label="Things" empty={<p>No things yet</p>} />);
    expect(screen.getByText("No things yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("counts the records, and how many a search shows", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<DataTable data={rows.slice(0, 1)} columns={columns} label="Things" />);
    expect(screen.getByText("1 record")).toBeInTheDocument();
    unmount();

    render(<DataTable data={rows} columns={columns} label="Things" noMatches="No things match." />);
    expect(screen.getByText("3 records")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "a");
    expect(screen.getByText("2 of 3 shown")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "zzz");
    expect(screen.getByText("No things match.")).toBeInTheDocument();
  });

  it("leaves a column marked noSearch out of the search", async () => {
    const user = userEvent.setup();
    const withSecretCity = col.columns([
      col.accessor("name", { header: "Name" }),
      col.accessor("city", { header: "City", meta: { noSearch: true } }),
    ]);
    render(<DataTable data={rows} columns={withSecretCity} label="Things" />);
    await user.type(screen.getByRole("searchbox", { name: "Search" }), "Boston");
    expect(screen.getByText("0 of 3 shown")).toBeInTheDocument();
  });

  it("cuts long text short and keeps the whole of it as a tooltip", () => {
    const narrow = col.columns([col.accessor("name", { header: "Name", meta: { maxWidth: 80 } })]);
    render(<DataTable data={rows} columns={narrow} label="Things" />);
    expect(screen.getByRole("cell", { name: "Northwind" })).toHaveAttribute("title", "Northwind");
  });

  it("starts sorted when asked, and keys rows by the given id", async () => {
    const user = userEvent.setup();
    const opened: number[] = [];
    render(
      <DataTable
        data={rows}
        columns={columns}
        label="Things"
        initialSort={{ id: "value", desc: true }}
        getRowId={(r) => `thing-${r.id}`}
        onRowClick={(r) => opened.push(r.id)}
      />,
    );
    expect(names()).toEqual(["acme", "Northwind", "Brightline"]);
    await user.click(screen.getByText("Brightline"));
    expect(opened).toEqual([3]);
  });

  it("shows a heading that can't sort as plain text", () => {
    const fixed = col.columns([col.accessor("name", { header: "Name", enableSorting: false })]);
    render(<DataTable data={rows} columns={fixed} label="Things" />);
    expect(screen.getByRole("columnheader", { name: "Name" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Name/ })).not.toBeInTheDocument();
  });
});
