import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CustomerPortal } from "./customer-portal";
import type { PortalOverview } from "@/lib/api/customer-portal";

const token = "a".repeat(43);
const empty = (): PortalOverview => ({
  expiresAt: new Date(Date.now() + 86400000).toISOString(),
  requests: [],
  jobs: [],
  invoices: [],
});
const response = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

beforeEach(() => {
  window.history.replaceState(null, "", `/portal#${token}`);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, "", "/");
});

describe("customer portal integration", () => {
  it("reads link without cookies, scrubs fragment, and submits a service request", async () => {
    const data = empty();
    const fetchMock = vi.fn(async (url: string, options: RequestInit) => {
      if (url.endsWith("/portal/requests")) {
        data.requests.push({
          id: "request-1",
          title: "Faucet repair",
          status: "NEW",
          preferredDate: "2027-01-01",
          preferredTime: "10:00",
          createdAt: new Date().toISOString(),
        });
        return response({ id: "request-1" }, 201);
      }
      expect(options.credentials).toBe("omit");
      expect(options.cache).toBe("no-store");
      expect(options.headers).toMatchObject({
        Authorization: `Bearer ${token}`,
      });
      return response(data);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<CustomerPortal />);
    await screen.findByText("No service requests yet.");
    expect(window.location.hash).toBe("");
    fireEvent.change(screen.getByLabelText("Service details"), {
      target: { value: "Faucet repair" },
    });
    fireEvent.change(screen.getByLabelText("Issue description"), {
      target: { value: "Water leaking" },
    });
    fireEvent.change(screen.getByLabelText("Service address"), {
      target: { value: "10 Oak St" },
    });
    fireEvent.change(screen.getByLabelText("Preferred date"), {
      target: { value: "2027-01-01" },
    });
    fireEvent.change(screen.getByLabelText("Preferred time"), {
      target: { value: "10:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit request" }));
    await screen.findByText("Faucet repair");
    expect(screen.getByText(/Your request has been submitted/)).toBeTruthy();
    const mutation = fetchMock.mock.calls.find(([url]) =>
      url.endsWith("/portal/requests"),
    );
    expect(mutation?.[1]).toMatchObject({
      method: "POST",
      credentials: "omit",
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(JSON.parse(String(mutation?.[1].body))).toEqual({
      title: "Faucet repair",
      description: "Water leaking",
      serviceAddress: "10 Oak St",
      preferredDate: "2027-01-01",
      preferredTime: "10:00",
    });
  });

  it("renders job and invoice details, submits feedback, and clears records after revocation", async () => {
    const data = empty();
    data.jobs.push({
      id: "job-1",
      requestId: "r-1",
      title: "Completed repair",
      status: "COMPLETED",
      scheduledStart: "2026-12-01T10:00:00Z",
      scheduledEnd: null,
      completedAt: "2026-12-01T11:00:00Z",
      feedbackSubmitted: false,
    });
    data.invoices.push({
      id: "invoice-1",
      invoiceNumber: "INV-001",
      status: "PARTIALLY_PAID",
      subtotal: "100.00",
      discount: "0.00",
      tax: "0.00",
      total: "100.00",
      amountPaid: "50.00",
      amountDue: "50.00",
      currency: "USD",
      issuedAt: "2026-12-01",
      dueAt: "2026-12-20",
      items: [],
    });
    let revoked = false;
    const fetchMock = vi.fn(async (url: string) => {
      if (revoked)
        return response({ message: "Invalid or expired portal access" }, 401);
      if (url.endsWith("/feedback")) {
        data.jobs[0]!.feedbackSubmitted = true;
        return response({ id: "feedback-1" }, 201);
      }
      return response(data);
    });
    vi.stubGlobal("fetch", fetchMock);
    render(<CustomerPortal />);
    await screen.findByText("Completed repair");
    expect(screen.getByText("Invoice INV-001")).toBeTruthy();
    expect(
      screen.getByText(/Online payment links are not available/),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Your rating"), {
      target: { value: "5" },
    });
    fireEvent.change(screen.getByLabelText("Feedback (optional)"), {
      target: { value: "Great work" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit feedback" }));
    await screen.findByText("Feedback submitted.");
    expect(
      fetchMock.mock.calls.some(([url]) =>
        url.endsWith("/portal/jobs/job-1/feedback"),
      ),
    ).toBe(true);
    revoked = true;
    fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
    await screen.findByText("Private access required");
    expect(screen.queryByText("Completed repair")).toBeNull();
    expect(screen.queryByText("Invoice INV-001")).toBeNull();
  });

  it("does not request customer records without an access link", async () => {
    window.history.replaceState(null, "", "/portal");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<CustomerPortal />);
    await screen.findByText("Private access required");
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
  });
});
