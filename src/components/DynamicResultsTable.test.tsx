import { expect, it, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import DynamicResultsTable from "./DynamicResultsTable";

const columns = [
  { description: "Title", type: "string" as const },
  { description: "Price", type: "number" as const },
  { description: "In Stock", type: "boolean" as const },
];

it("renders dynamic columns and formatted row values", () => {
  render(
    <DynamicResultsTable
      columns={columns}
      rows={[
        { Title: "Atomic Habits", Price: 16.99, "In Stock": true },
        { Title: "The Hobbit", Price: 11.25, "In Stock": false },
      ]}
      start={0}
      pageSize={20}
      total={12}
      onPageChange={vi.fn()}
    />,
  );

  const table = within(screen.getByRole("table", { name: "Execution results" }));
  expect(table.getAllByRole("columnheader").map((header) => header.textContent))
    .toEqual(["Title", "Price", "In Stock", "Details"]);
  expect(table.getByRole("cell", { name: "16.99" })).toBeInTheDocument();
  expect(table.getByRole("cell", { name: "Yes" })).toBeInTheDocument();
  expect(table.getByRole("cell", { name: "No" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
});

it("keeps extra fields out of the overview and reveals full values one row at a time", async () => {
  const user = userEvent.setup();
  render(
    <DynamicResultsTable
      columns={[...columns, { description: "Edition.notes", type: "string" }]}
      rows={[
        { Title: "Atomic Habits", "Edition.notes": "First edition" },
        { Title: "The Hobbit", "Edition.notes": "Illustrated edition" },
      ]}
      start={0}
      pageSize={20}
      total={2}
      onPageChange={vi.fn()}
    />,
  );

  expect(screen.queryByRole("columnheader", { name: "Edition.notes" })).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Show details for result 1" }));
  expect(screen.getByText("First edition")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Show details for result 2" }));
  expect(screen.queryByText("First edition")).not.toBeInTheDocument();
  expect(screen.getByText("Illustrated edition")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Hide details for result 2" }));

  await user.click(screen.getByText("Choose columns"));
  await user.click(screen.getByRole("checkbox", { name: "Edition.notes" }));
  expect(screen.getByRole("columnheader", { name: "Edition.notes" })).toBeVisible();
  expect(screen.getByRole("cell", { name: "Illustrated edition" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Reset columns" }));
  expect(screen.queryByRole("columnheader", { name: "Edition.notes" })).not.toBeInTheDocument();
});

it("requests the next and previous start points", async () => {
  const user = userEvent.setup();
  const onPageChange = vi.fn();

  const { rerender } = render(
    <DynamicResultsTable
      columns={columns}
      rows={[{ Title: "Atomic Habits", Price: 16.99, "In Stock": true }]}
      start={0}
      pageSize={20}
      total={25}
      onPageChange={onPageChange}
    />,
  );

  await user.click(screen.getByText("Choose columns"));
  await user.click(screen.getByRole("checkbox", { name: "Price" }));
  await user.click(screen.getByRole("button", { name: "Show details for result 1" }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  expect(onPageChange).toHaveBeenCalledWith(20);

  rerender(
    <DynamicResultsTable
      columns={columns}
      rows={[{ Title: "The Hobbit", Price: 11.25, "In Stock": true }]}
      start={20}
      pageSize={20}
      total={25}
      onPageChange={onPageChange}
    />,
  );

  expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  expect(screen.getByRole("checkbox", { name: "Price" })).not.toBeChecked();
  expect(screen.getByRole("button", { name: "Show details for result 21" })).toHaveAttribute("aria-expanded", "false");
  await user.click(screen.getByRole("button", { name: "Previous" }));
  expect(onPageChange).toHaveBeenCalledWith(0);
});

it("resizes columns with keyboard and mouse and restores the responsive layout", async () => {
  const user = userEvent.setup();
  render(
    <DynamicResultsTable
      columns={columns}
      rows={[{ Title: "Atomic Habits", Price: 16.99 }]}
      start={0}
      pageSize={20}
      total={1}
      onPageChange={vi.fn()}
    />,
  );
  const table = screen.getByRole("table", { name: "Execution results" });
  const firstColumn = table.querySelector("col");
  const handle = screen.getByRole("button", { name: /Resize Title column/ });

  handle.focus();
  await user.keyboard("{ArrowRight}");
  expect(firstColumn).toHaveStyle({ width: "160px" });
  await user.keyboard("{ArrowLeft}");
  expect(firstColumn).toHaveStyle({ width: "150px" });

  fireEvent.mouseDown(handle, { clientX: 100 });
  fireEvent.mouseMove(document, { clientX: 140 });
  fireEvent.mouseUp(document, { clientX: 140 });
  expect(firstColumn).toHaveStyle({ width: "190px" });

  await user.click(screen.getByRole("button", { name: "Reset column widths" }));
  expect(firstColumn).not.toHaveStyle({ width: "190px" });
  expect(screen.queryByRole("button", { name: "Reset column widths" })).not.toBeInTheDocument();
});

it("opens the selected cell's full formatted value and closes the dialog", async () => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) { this.setAttribute("open", ""); },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });

  try {
    const user = userEvent.setup();
    const title = "A long title that might be truncated in the table";
    render(
      <DynamicResultsTable
        columns={columns}
        rows={[{ Title: title, Price: 16.99, "In Stock": false }]}
        start={0}
        pageSize={20}
        total={1}
        onPageChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: title }));
    let dialog = screen.getByRole("dialog", { name: "Title" });
    expect(within(dialog).getByText(title)).toBeVisible();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    const stock = screen.getByRole("button", { name: "No" });
    stock.focus();
    await user.keyboard("{Enter}");
    dialog = screen.getByRole("dialog", { name: "In Stock" });
    expect(within(dialog).getByText("No")).toBeVisible();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  } finally {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  }
});
