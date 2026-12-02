import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";

import { AccessPanel } from "./AccessPanel";
import { AccessSide } from "./AccessSide";

const renderPanel = () =>
  render(
    <AccessPanel>
      <AccessSide side="login">Login</AccessSide>
      <AccessSide side="signup">Sign-up</AccessSide>
    </AccessPanel>,
  );

const tab = (name: string) => screen.getByRole("tab", { name });

test("the phone tabs start on the login and switch to the sign-up", () => {
  const { container } = renderPanel();
  const panel = container.querySelector(".access-panel")!;

  expect(tab("Ya soy cliente").getAttribute("aria-selected")).toBe("true");
  expect(panel.getAttribute("data-side")).toBe("login");

  fireEvent.click(tab("Soy nuevo"));

  expect(tab("Soy nuevo").getAttribute("aria-selected")).toBe("true");
  expect(tab("Ya soy cliente").getAttribute("aria-selected")).toBe("false");
  expect(panel.getAttribute("data-side")).toBe("signup");
});

test("each tab controls its half, which is labelled by it", () => {
  renderPanel();

  expect(tab("Ya soy cliente").getAttribute("aria-controls")).toBe(
    "access-login",
  );
  expect(tab("Soy nuevo").getAttribute("aria-controls")).toBe("access-signup");
  expect(screen.getByRole("tabpanel", { name: "Ya soy cliente" }).id).toBe(
    "access-login",
  );
  expect(screen.getByRole("tabpanel", { name: "Soy nuevo" }).id).toBe(
    "access-signup",
  );
});

test("only the selected tab is in the tab order and the arrows move between them", () => {
  renderPanel();

  expect(tab("Ya soy cliente").tabIndex).toBe(0);
  expect(tab("Soy nuevo").tabIndex).toBe(-1);

  tab("Ya soy cliente").focus();
  fireEvent.keyDown(tab("Ya soy cliente"), { key: "ArrowRight" });

  expect(tab("Soy nuevo").getAttribute("aria-selected")).toBe("true");
  expect(tab("Soy nuevo").tabIndex).toBe(0);
  expect(document.activeElement).toBe(tab("Soy nuevo"));

  fireEvent.keyDown(tab("Soy nuevo"), { key: "ArrowLeft" });

  expect(tab("Ya soy cliente").getAttribute("aria-selected")).toBe("true");
  expect(document.activeElement).toBe(tab("Ya soy cliente"));

  fireEvent.keyDown(tab("Ya soy cliente"), { key: "End" });

  expect(tab("Soy nuevo").getAttribute("aria-selected")).toBe("true");

  fireEvent.keyDown(tab("Soy nuevo"), { key: "Home" });

  expect(tab("Ya soy cliente").getAttribute("aria-selected")).toBe("true");
  expect(document.activeElement).toBe(tab("Ya soy cliente"));
});
