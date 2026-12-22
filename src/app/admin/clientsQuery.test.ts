import { describe, expect, test } from "vitest";

import type { ListedClient } from "./adminClients";
import {
  clientsHref,
  clientsPage,
  clientsQueryFrom,
  type ClientsQuery,
} from "./clientsQuery";

const client = (storeName: string, city = "Rosario"): ListedClient => ({
  id: storeName,
  storeName,
  city,
  minimumRequired: false,
});
const names = (clients: ListedClient[]) => clients.map((c) => c.storeName);
const base: ClientsQuery = {
  status: "approved",
  page: 1,
  pageSize: 5,
  preferredPageSize: 5,
};

describe("clientsQueryFrom", () => {
  test("junk, repeated or bare-dash orders mean no order, and a bad page is the first", () => {
    for (const orden of ["precio", "-", "", ["city", "storeName"]]) {
      expect(clientsQueryFrom({ orden }).order).toBeUndefined();
    }
    expect(clientsQueryFrom({ pagina: "abc" }).page).toBe(1);
  });

  test("a column sorts ascending and with a dash descending", () => {
    expect(clientsQueryFrom({ orden: "city" }).order).toEqual({
      column: "city",
      descending: false,
    });
    expect(clientsQueryFrom({ orden: "-storeName" }).order).toEqual({
      column: "storeName",
      descending: true,
    });
  });

  test("the saved size is used when the address has none, and the address wins", () => {
    expect(clientsQueryFrom({}, "30")).toMatchObject({
      pageSize: 30,
      preferredPageSize: 30,
    });
    expect(clientsQueryFrom({ "por-pagina": "10" }, "30")).toMatchObject({
      pageSize: 10,
      preferredPageSize: 30,
    });
    expect(clientsQueryFrom({ "por-pagina": "7" }, "x").pageSize).toBe(5);
  });

  test("only ?estado=bloqueados lists the blocked", () => {
    expect(clientsQueryFrom({ estado: "bloqueados" }).status).toBe("blocked");
    expect(clientsQueryFrom({ estado: "otro" }).status).toBe("approved");
  });
});

describe("clientsHref", () => {
  test("the plain list is /admin and the blocked tab survives a round trip", () => {
    expect(clientsHref(base)).toBe("/admin");
    const query = clientsQueryFrom({
      estado: "bloqueados",
      orden: "-city",
      pagina: "3",
      "por-pagina": "10",
    });
    expect(clientsHref(query)).toBe(
      "/admin?estado=bloqueados&orden=-city&por-pagina=10&pagina=3",
    );
    expect(
      clientsQueryFrom(
        Object.fromEntries(
          new URL(clientsHref(query), "http://x").searchParams,
        ),
      ),
    ).toEqual(query);
  });

  test("a size other than the saved one stays in the address even on the first page", () => {
    expect(clientsHref({ ...base, pageSize: 30 })).toBe("/admin?por-pagina=30");
  });
});

describe("clientsPage", () => {
  const many = Array.from({ length: 7 }, (_, n) => client(`Local ${n + 1}`));

  test("sorts by name by default, with numbers inside names in order", () => {
    const list = [client("Local 10"), client("Local 2"), client("Álamo")];
    expect(names(clientsPage(list, base).rows)).toEqual([
      "Álamo",
      "Local 2",
      "Local 10",
    ]);
  });

  test("a page past the last one shows the last", () => {
    const result = clientsPage(many, { ...base, page: 99 });
    expect(result).toMatchObject({ page: 2, pages: 2, total: 7 });
    expect(names(result.rows)).toEqual(["Local 6", "Local 7"]);
  });

  test("descending order keeps ties in name order", () => {
    const list = [
      client("B", "Salta"),
      client("A", "Salta"),
      client("C", "Jujuy"),
    ];
    const order = { column: "city", descending: true } as const;
    expect(names(clientsPage(list, { ...base, order }).rows)).toEqual([
      "A",
      "B",
      "C",
    ]);
  });
});
