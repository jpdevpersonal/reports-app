import { expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import InputPage from "./InputPage";

function renderPage() {
  render(
    <MemoryRouter initialEntries={["/reports/2/input"]}>
      <Routes>
        <Route path="/reports/:id/input" element={<InputPage />} />
        <Route path="/reports/:id" element={<h1>Next page</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

it.each([
  [1, 2],
  [1, 3],
  [2, 3],
])("validates fields %i and %i only on submission", async (first, second) => {
  const user = userEvent.setup();
  renderPage();
  const submit = screen.getByRole("button", { name: "Submit" });
  const firstInput = screen.getByRole("textbox", { name: `Field ${first}` });
  const secondInput = screen.getByRole("textbox", { name: `Field ${second}` });

  expect(submit).toBeEnabled();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  await user.type(firstInput, "abcdef");
  await user.type(secondInput, "abcde");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  screen.getAllByRole("textbox").forEach((input) => {
    expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  await user.click(submit);
  expect(screen.queryByRole("heading", { name: "Next page" })).not.toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent(
    "At least two fields must contain more than 5 characters",
  );
  expect(firstInput).not.toHaveAttribute("aria-invalid", "true");
  screen.getAllByRole("textbox").filter((input) => input !== firstInput).forEach((input) => {
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription(/At least two fields/);
  });

  await user.type(secondInput, "f");
  expect(secondInput).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Next page" })).not.toBeInTheDocument();
  await user.click(submit);
  expect(screen.getByRole("heading", { name: "Next page" })).toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("marks all empty fields invalid after Submit and updates errors only on resubmission", async () => {
  const user = userEvent.setup();
  renderPage();
  const submit = screen.getByRole("button", { name: "Submit" });
  await user.click(submit);
  const inputs = screen.getAllByRole("textbox");
  inputs.forEach((input) => expect(input).toHaveAttribute("aria-invalid", "true"));
  await user.type(inputs[0], "abcdef");
  expect(inputs[0]).toHaveAttribute("aria-invalid", "true");
  await user.click(submit);
  expect(inputs[0]).not.toHaveAttribute("aria-invalid", "true");
  expect(inputs[1]).toHaveAttribute("aria-invalid", "true");
  expect(inputs[2]).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(submit).toBeEnabled();
});

it("opens the next page when all three fields are valid", async () => {
  const user = userEvent.setup();
  renderPage();
  for (const input of screen.getAllByRole("textbox")) {
    await user.type(input, "abcdef");
  }
  await user.click(screen.getByRole("button", { name: "Submit" }));
  expect(screen.getByRole("heading", { name: "Next page" })).toBeInTheDocument();
});
