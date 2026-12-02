import { expect, test, vi } from "vitest";

import { logOut } from "./actions";

const supabase = vi.hoisted(() => ({ signOut: vi.fn() }));
vi.mock("@/auth/sessionClient", () => ({
  createSessionClient: async () => ({ auth: { signOut: supabase.signOut } }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect:${url}`);
  },
}));

test("logging out ends the session and goes to the home", async () => {
  supabase.signOut.mockResolvedValue({ error: null });

  await expect(logOut()).rejects.toThrow("redirect:/");
  expect(supabase.signOut).toHaveBeenCalledTimes(1);
});

test("logging out still clears this browser and goes home when the sign out fails", async () => {
  supabase.signOut.mockReset();
  supabase.signOut
    .mockRejectedValueOnce(new Error("network down"))
    .mockResolvedValueOnce({ error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});

  await expect(logOut()).rejects.toThrow("redirect:/");
  expect(supabase.signOut).toHaveBeenLastCalledWith({ scope: "local" });
});
