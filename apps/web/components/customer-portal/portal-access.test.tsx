import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { PortalAccess } from "./portal-access";
import type { PortalAccessDetails } from "@/lib/api/customer-portal";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("generates a one-time shareable link and revokes it with confirmation", async () => {
  const link = "http://localhost:3001/portal#" + "b".repeat(43);
  const data: PortalAccessDetails = { links: [], feedback: [] };
  const fetchMock = vi.fn(async (url: string, options: RequestInit) => {
    expect(url).toContain("/customers/customer-a/portal-links");
    expect(options.headers).toMatchObject({ "x-organization-id": "org-a" });
    let result: unknown = data;
    if (options.method === "POST") {
      expect(JSON.parse(String(options.body))).toEqual({ expiresInDays: 7 });
      const expiresAt = new Date(Date.now() + 86400000).toISOString();
      data.links.push({
        id: "link-a",
        createdAt: new Date().toISOString(),
        expiresAt,
        revokedAt: null,
      });
      result = { id: "link-a", url: link, expiresAt };
    } else if (options.method === "DELETE") {
      expect(url).toMatch(/portal-links\/link-a$/);
      data.links[0]!.revokedAt = new Date().toISOString();
      result = { id: "link-a" };
    }
    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <PortalAccess
        organizationId="org-a"
        customerId="customer-a"
        active
        timeZone="UTC"
      />
    </QueryClientProvider>,
  );
  await screen.findByText("No access links yet.");
  fireEvent.click(screen.getByRole("button", { name: "Generate access link" }));
  const generated = await screen.findByLabelText(/Copy this link now/);
  expect((generated as HTMLInputElement).value).toBe(link);
  const revoke = await screen.findByRole("button", {
    name: /^Revoke$/,
  });
  fireEvent.click(revoke);
  const dialog = await screen.findByRole("dialog");
  expect(within(dialog).getByText("Revoke customer access?")).toBeTruthy();
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Revoke access" }),
  );
  await screen.findByText("Access link revoked.");
  expect(screen.queryByLabelText(/Copy this link now/)).toBeNull();
  await screen.findByText(/Revoked · Created/);
});
