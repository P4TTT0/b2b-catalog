import { act, cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { useCaptcha } from "./useCaptcha";

const turnstile = vi.hoisted(() => ({
  props: {} as Record<string, (...args: unknown[]) => void>,
  reset: vi.fn(),
}));
vi.mock("@marsidev/react-turnstile", async () => {
  const { useImperativeHandle } = await import("react");
  return {
    Turnstile: ({
      ref,
      ...props
    }: {
      ref: React.Ref<{ reset: () => void }>;
    } & typeof turnstile.props) => {
      turnstile.props = props;
      useImperativeHandle(ref, () => ({ reset: turnstile.reset }));
      return null;
    },
  };
});

// Every render of the form with the state it saw and whether the button was enabled.
const renders: { state: object; ready: boolean }[] = [];

function Form() {
  const [state, setState] = useState<object>({ error: "x" });
  const captcha = useCaptcha(state, "slot");
  renders.push({ state, ready: captcha.ready });
  return (
    <form>
      {captcha.widget}
      <button
        type="button" // A new object with the same content, like the same error twice in a row.
        onClick={() => setState({ error: "x" })}
      >
        finish
      </button>
      <button type="submit" disabled={!captcha.ready}>
        {captcha.label("Enviar")}
      </button>
    </form>
  );
}

const submit = () =>
  screen.getByRole("button", { name: /Verific|Enviar|Completá|No pudimos/ });
const token = () =>
  (document.querySelector("[name=captchaToken]") as HTMLInputElement).value;

// Restores the key even when an assertion in the test that unset it fails.
afterEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "test-site-key");
});

beforeEach(() => {
  vi.clearAllMocks();
  renders.length = 0;
  render(<Form />);
});

test("the button waits, disabled, until the widget gives a token", () => {
  expect(submit().textContent).toBe("Verificando…");
  expect((submit() as HTMLButtonElement).disabled).toBe(true);

  act(() => turnstile.props.onSuccess("tok"));

  expect(submit().textContent).toBe("Enviar");
  expect((submit() as HTMLButtonElement).disabled).toBe(false);
  expect(token()).toBe("tok");
});

test("asks to complete the checkbox when the widget needs the user", () => {
  act(() => turnstile.props.onBeforeInteractive());

  expect(submit().textContent).toBe("Completá la verificación");
  expect((submit() as HTMLButtonElement).disabled).toBe(true);
});

test.each(["onError", "scriptError"])(
  "a widget that cannot load (%s) tells the user to reload",
  (source) => {
    act(() => {
      if (source === "onError") turnstile.props.onError("200500");
      else
        (
          turnstile.props.scriptOptions as unknown as { onError: () => void }
        ).onError();
    });

    expect(submit().textContent).toBe(
      "No pudimos cargar la verificación. Recargá la página.",
    );
    expect((submit() as HTMLButtonElement).disabled).toBe(true);
  },
);

test("an expired token disables the button until the widget refreshes it", () => {
  act(() => turnstile.props.onSuccess("tok"));
  act(() => turnstile.props.onExpire());

  expect((submit() as HTMLButtonElement).disabled).toBe(true);
  expect(token()).toBe("");
});

test("the widget is reset after the form action returns, since a token works once", () => {
  act(() => turnstile.props.onSuccess("tok"));
  expect(turnstile.reset).not.toHaveBeenCalled();

  act(() => screen.getByText("finish").click());

  expect(turnstile.reset).toHaveBeenCalledTimes(1);
  expect(submit().textContent).toBe("Verificando…");
  expect(token()).toBe("");
});

test("the spent token is never usable, not even for one render, when the same result comes twice", () => {
  act(() => turnstile.props.onSuccess("tok"));
  const before = renders.length;

  act(() => screen.getByText("finish").click());

  const after = renders.slice(before);
  expect(after.length).toBeGreaterThan(0);
  expect(after.every(({ ready }) => !ready)).toBe(true);
  expect(turnstile.reset).toHaveBeenCalledTimes(1);
});

test("without a site key it says so in the console and does not wait forever", () => {
  cleanup();
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "");
  const error = vi.spyOn(console, "error").mockImplementation(() => {});

  render(<Form />);

  expect(submit().textContent).toContain("Recargá la página");
  expect((submit() as HTMLButtonElement).disabled).toBe(true);
  expect(error.mock.calls[0][0]).toContain("NEXT_PUBLIC_TURNSTILE_SITE_KEY");
});

test("the widget takes no space until the visitor must act, then sits in its slot", () => {
  const wrapper = () =>
    document.querySelector("[name=captchaToken]")!.nextElementSibling!;
  expect(turnstile.props.options).toMatchObject({
    appearance: "interaction-only",
  });
  expect(wrapper().className).toBe("sr-only");

  act(() => turnstile.props.onBeforeInteractive());
  expect(wrapper().className).toBe("slot");

  act(() => turnstile.props.onSuccess("tok"));
  expect(wrapper().className).toBe("sr-only");
});
