"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ServiceRequestStatusBadge } from "@/components/service-requests/request-badges";
import { JobStatusBadge } from "@/components/jobs/job-badges";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-badges";
import { ApiError } from "@/lib/api";
import {
  getPortal,
  submitPortalFeedback,
  submitPortalRequest,
  type PortalOverview,
} from "@/lib/api/customer-portal";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";

const panel = "rounded-2xl border border-border bg-card p-5 sm:p-6";
const invalidMessage =
  "This access link is invalid, expired, or revoked. Ask your service provider for a new link.";
const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function CustomerPortal() {
  const [token, setToken] = useState<string | null>(null);
  const activeToken = useRef<string | null>(null);
  const refreshSequence = useRef(0);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<PortalOverview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function readLink() {
      const fragment = window.location.hash.slice(1);
      if (fragment) {
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
        setData(null);
        setError("");
        setNotice("");
        const nextToken = /^[A-Za-z0-9_-]{43}$/.test(fragment)
          ? fragment
          : null;
        activeToken.current = nextToken;
        setBusy(false);
        setToken(nextToken);
      }
      setReady(true);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);

  const fail = useCallback((cause: unknown) => {
    if (cause instanceof ApiError && cause.isUnauthorized) {
      activeToken.current = null;
      setToken(null);
      setData(null);
      setError(invalidMessage);
    } else {
      setError("Unable to complete the request. Please try again.");
    }
  }, []);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!token) return;
      const sequence = ++refreshSequence.current;
      try {
        const result = await getPortal(token, signal);
        if (
          signal?.aborted ||
          activeToken.current !== token ||
          sequence !== refreshSequence.current
        )
          return;
        setData(result);
        setError("");
      } catch (cause) {
        if (
          signal?.aborted ||
          activeToken.current !== token ||
          sequence !== refreshSequence.current
        )
          return;
        setData(null);
        fail(cause);
      }
    },
    [token, fail],
  );

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const update = () => void refresh(controller.signal);
    update();
    const interval = window.setInterval(update, 30000);
    window.addEventListener("focus", update);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", update);
    };
  }, [token, refresh]);

  useEffect(() => {
    if (!data) return;
    const delay = new Date(data.expiresAt).getTime() - Date.now();
    if (delay > 2147483647) return; // Long-lived links are rechecked by polling.
    const timeout = window.setTimeout(
      () => {
        activeToken.current = null;
        setData(null);
        setToken(null);
        setError(invalidMessage);
      },
      Math.max(0, delay),
    );
    return () => window.clearTimeout(timeout);
  }, [data]);

  async function request(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const read = (name: string) => String(values.get(name) ?? "").trim();
    const body = {
      title: read("title"),
      description: read("description"),
      serviceAddress: read("address"),
      preferredDate: read("date"),
      preferredTime: read("time"),
    };
    if (
      !body.title ||
      !body.description ||
      !body.serviceAddress ||
      !body.preferredDate ||
      !body.preferredTime
    ) {
      setError("Please complete all request fields.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await submitPortalRequest(token, body);
      if (activeToken.current !== token) return;
      form.reset();
      setNotice(
        "Your request has been submitted. Your provider will review your preferred appointment.",
      );
      await refresh();
    } catch (cause) {
      if (activeToken.current === token) fail(cause);
    } finally {
      if (activeToken.current === token) setBusy(false);
    }
  }

  async function sendFeedback(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (!token || busy) return;
    const values = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await submitPortalFeedback(token, id, {
        rating: Number(values.get("rating")),
        comment: String(values.get("comment") ?? "").trim(),
      });
      if (activeToken.current !== token) return;
      setNotice("Thank you for your feedback.");
      await refresh();
    } catch (cause) {
      if (activeToken.current !== token) return;
      if (cause instanceof ApiError && cause.status === 409) {
        await refresh();
        setError(
          "Feedback has already been submitted or this job is no longer eligible.",
        );
      } else fail(cause);
    } finally {
      if (activeToken.current === token) setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b pb-6">
        <div>
          <p className="text-sm font-semibold text-muted-foreground">
            OpsPilot · Customer self-service
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">
            Customer portal
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage your service requests, appointments and invoices.
          </p>
        </div>
        {data && (
          <Button
            variant="outline"
            onClick={() => void refresh()}
            disabled={busy}
          >
            Refresh
          </Button>
        )}
      </header>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 p-4 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {notice && data && (
        <p role="status" className="rounded-lg border bg-muted p-4 text-sm">
          {notice}
        </p>
      )}
      {!ready || (token && !data && !error) ? (
        <p role="status">Loading your portal…</p>
      ) : !token ? (
        <section className={panel}>
          <h2 className="text-lg font-semibold">Private access required</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {invalidMessage} If you already have a link, open it again to
            restore access.
          </p>
        </section>
      ) : !data ? (
        <section className={panel}>
          <Button onClick={() => void refresh()}>Try again</Button>
        </section>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <section className={panel}>
              <h2 className="text-lg font-semibold">Request a service</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Tell us what you need. Your preferred appointment is not a
                confirmed booking.
              </p>
              <form onSubmit={request} className="mt-5 grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="portal-title">Service details</Label>
                  <Input
                    id="portal-title"
                    name="title"
                    maxLength={200}
                    required
                    placeholder="e.g. Kitchen sink repair"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="portal-description">Issue description</Label>
                  <Textarea
                    id="portal-description"
                    name="description"
                    maxLength={5000}
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="portal-address">Service address</Label>
                  <Textarea
                    id="portal-address"
                    name="address"
                    maxLength={500}
                    required
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="grid gap-2">
                    <Label htmlFor="portal-date">Preferred date</Label>
                    <Input id="portal-date" name="date" type="date" required />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="portal-time">Preferred time</Label>
                    <Input id="portal-time" name="time" type="time" required />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Use the local time at the service address.
                </p>
                <Button disabled={busy} type="submit">
                  {busy ? "Please wait…" : "Submit request"}
                </Button>
              </form>
            </section>
            <section className={panel}>
              <h2 className="text-lg font-semibold">My requests</h2>
              {data.requests.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  No service requests yet.
                </p>
              ) : (
                <ul className="mt-4 divide-y">
                  {data.requests.map((row) => (
                    <li
                      key={row.id}
                      className="flex flex-wrap items-start justify-between gap-2 py-3"
                    >
                      <div className="min-w-0">
                        <p className="break-words font-medium">{row.title}</p>
                        <p className="text-sm text-muted-foreground">
                          Preferred: {formatDate(row.preferredDate)}{" "}
                          {row.preferredTime}
                        </p>
                      </div>
                      <ServiceRequestStatusBadge status={row.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <section className={panel}>
            <h2 className="text-lg font-semibold">
              Appointments & job progress
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Appointment times are shown in your device’s local timezone.
            </p>
            {data.jobs.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No confirmed jobs yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {data.jobs.map((row) => (
                  <article
                    key={row.id}
                    className="min-w-0 rounded-xl border p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="break-words font-medium">{row.title}</h3>
                      <JobStatusBadge status={row.status} />
                    </div>
                    {row.scheduledStart && row.status !== "CANCELLED" && (
                      <p className="mt-2 text-sm">
                        {formatDateTime(row.scheduledStart, localZone())}
                        {row.scheduledEnd &&
                          ` – ${formatDateTime(row.scheduledEnd, localZone())}`}
                      </p>
                    )}
                    {row.status === "COMPLETED" &&
                      (row.feedbackSubmitted ? (
                        <p className="mt-3 text-sm text-muted-foreground">
                          Feedback submitted.
                        </p>
                      ) : (
                        <form
                          className="mt-4 grid gap-3 border-t pt-4"
                          onSubmit={(event) => void sendFeedback(event, row.id)}
                        >
                          <Label htmlFor={`rating-${row.id}`}>
                            Your rating
                          </Label>
                          <select
                            className="rounded-md border bg-background p-2 text-sm"
                            name="rating"
                            id={`rating-${row.id}`}
                            required
                            defaultValue=""
                          >
                            <option value="" disabled>
                              Select a rating
                            </option>
                            {[5, 4, 3, 2, 1].map((rating) => (
                              <option key={rating} value={rating}>
                                {rating} / 5
                              </option>
                            ))}
                          </select>
                          <Label htmlFor={`comment-${row.id}`}>
                            Feedback (optional)
                          </Label>
                          <Textarea
                            id={`comment-${row.id}`}
                            name="comment"
                            maxLength={2000}
                          />
                          <Button
                            type="submit"
                            variant="outline"
                            disabled={busy}
                          >
                            Submit feedback
                          </Button>
                        </form>
                      ))}
                  </article>
                ))}
              </div>
            )}
          </section>
          <section className={panel}>
            <h2 className="text-lg font-semibold">Invoices & payments</h2>
            {data.invoices.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No issued invoices yet.
              </p>
            ) : (
              <div className="mt-4 grid gap-4">
                {data.invoices.map((row) => (
                  <article key={row.id} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-medium">
                        Invoice {row.invoiceNumber}
                      </h3>
                      <InvoiceStatusBadge status={row.status} />
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Issued {formatDate(row.issuedAt)} · Due{" "}
                      {formatDate(row.dueAt)}
                    </p>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3">
                      {[
                        ["Total", row.total],
                        ["Paid", row.amountPaid],
                        ["Balance due", row.amountDue],
                      ].map(([label, amount]) => (
                        <div key={label}>
                          <p className="text-xs text-muted-foreground">
                            {label}
                          </p>
                          <p className="font-semibold">
                            {formatMoney(amount, row.currency)}
                          </p>
                        </div>
                      ))}
                    </div>
                    {row.items.length > 0 && (
                      <details className="mt-4 border-t pt-3 text-sm">
                        <summary className="cursor-pointer font-medium">
                          Invoice details
                        </summary>
                        <ul className="mt-3 space-y-2">
                          {row.items.map((item, i) => (
                            <li
                              key={i}
                              className="flex flex-wrap justify-between gap-2"
                            >
                              <span className="break-words">
                                {item.description} × {item.quantity}
                              </span>
                              <span>
                                {formatMoney(item.amount, row.currency)}
                              </span>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-3 text-muted-foreground">
                          Subtotal {formatMoney(row.subtotal, row.currency)} ·
                          Discount {formatMoney(row.discount, row.currency)} ·
                          Tax {formatMoney(row.tax, row.currency)}
                        </p>
                      </details>
                    )}
                    {row.status !== "VOID" && Number(row.amountDue) > 0 && (
                      <p className="mt-3 text-sm text-muted-foreground">
                        Contact your service provider to arrange payment. Online
                        payment links are not available.
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      <footer className="text-xs text-muted-foreground">
        Keep your access link private. Reopen the original link if you reload or
        close this page.
      </footer>
    </main>
  );
}
