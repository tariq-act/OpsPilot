"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  createPortalLink,
  listPortalLinks,
  revokePortalLink,
} from "@/lib/api/customer-portal";
import { formatDateTime } from "@/lib/format";
import { toUserErrorMessage } from "@/lib/query/errors";

export function PortalAccess({
  organizationId,
  customerId,
  active,
  timeZone,
}: {
  organizationId: string;
  customerId: string;
  active: boolean;
  timeZone: string;
}) {
  const query = useQuery({
    queryKey: ["customer-portal-management", organizationId, customerId],
    queryFn: () => listPortalLinks(organizationId, customerId),
  });
  const [days, setDays] = useState("7");
  const [generated, setGenerated] = useState<string | null>(null);
  const [revokeId, setRevokeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function generate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    setGenerated(null);
    try {
      const result = await createPortalLink(
        organizationId,
        customerId,
        Number(days),
      );
      setGenerated(result.url);
      await query.refetch();
    } catch (cause) {
      setError(toUserErrorMessage(cause, "Unable to generate access link."));
    } finally {
      setBusy(false);
    }
  }

  async function revoke() {
    if (!revokeId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await revokePortalLink(organizationId, customerId, revokeId);
      setGenerated(null);
      setRevokeId(null);
      setNotice("Access link revoked.");
      await query.refetch();
    } catch (cause) {
      setError(toUserErrorMessage(cause, "Unable to revoke link."));
      setRevokeId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <h2 className="font-semibold">Customer portal</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Create a secure link for this customer's records. Anyone with the link
        can access the customer portal until it expires or is revoked. Share it
        privately with the verified customer.
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-3 text-sm">
          {notice}
        </p>
      )}
      {active ? (
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={generate}
        >
          <div className="grid gap-2">
            <Label htmlFor="portal-expiration">Expires in (days)</Label>
            <Input
              className="w-36"
              id="portal-expiration"
              type="number"
              min={1}
              max={30}
              step={1}
              required
              value={days}
              onChange={(event) => setDays(event.target.value)}
            />
          </div>
          <Button type="submit" disabled={busy}>
            Generate access link
          </Button>
        </form>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Inactive customers cannot use portal links.
        </p>
      )}
      {generated && (
        <div className="mt-4 grid gap-2 rounded-lg border p-3">
          <Label htmlFor="generated-portal-link">
            Copy this link now — it will not be shown again.
          </Label>
          <Input
            id="generated-portal-link"
            readOnly
            value={generated}
            onFocus={(event) => event.target.select()}
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(generated);
                  setNotice("Link copied. Share it privately.");
                } catch {
                  setError("Copy the link manually from the field above.");
                }
              }}
            >
              Copy link
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setGenerated(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      )}
      <h3 className="mt-6 text-sm font-semibold">Access history</h3>
      {query.isPending ? (
        <p role="status" className="mt-3 text-sm">
          Loading access history…
        </p>
      ) : query.isError ? (
        <div className="mt-3 flex items-center gap-2">
          <p role="alert" className="text-sm text-destructive">
            Unable to load access history.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Retry
          </Button>
        </div>
      ) : !query.data.links.length ? (
        <p className="mt-3 text-sm text-muted-foreground">
          No access links yet.
        </p>
      ) : (
        <ul className="mt-2 divide-y">
          {query.data.links.map((link) => {
            const status = link.revokedAt
              ? "Revoked"
              : new Date(link.expiresAt) <= new Date()
                ? "Expired"
                : "Active";
            return (
              <li
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <p className="font-medium">
                    {status} · Created{" "}
                    {formatDateTime(link.createdAt, timeZone)}
                  </p>
                  <p className="text-muted-foreground">
                    Expires {formatDateTime(link.expiresAt, timeZone)}
                  </p>
                </div>
                {status === "Active" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => setRevokeId(link.id)}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <h3 className="mt-6 text-sm font-semibold">Customer feedback</h3>
      {query.isSuccess &&
        (query.data.feedback.length ? (
          <ul className="mt-2 divide-y">
            {query.data.feedback.map((row) => (
              <li key={row.id} className="py-3 text-sm">
                <p className="font-medium">
                  {row.title} · {row.rating}/5
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(row.createdAt, timeZone)}
                </p>
                {row.comment && (
                  <p className="mt-1 whitespace-pre-wrap break-words">
                    {row.comment}
                  </p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            No feedback submitted yet.
          </p>
        ))}
      <Dialog
        open={Boolean(revokeId)}
        onOpenChange={(open) => {
          if (!open && !busy) setRevokeId(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke customer access?</DialogTitle>
            <DialogDescription>
              This link will immediately stop authorizing portal requests. You
              can generate a new link if needed.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setRevokeId(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={busy}
              onClick={() => void revoke()}
            >
              Revoke access
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
