import { api } from "@/lib/api";
import { organizationHeaders } from "@/lib/api/org-headers";
import type {
  ServiceRequestStatus,
  JobStatus,
  InvoiceStatus,
} from "@/lib/types";

export interface PortalRequestInput {
  title: string;
  description: string;
  serviceAddress: string;
  preferredDate: string;
  preferredTime: string;
}

export interface PortalOverview {
  expiresAt: string;
  requests: {
    id: string;
    title: string;
    status: ServiceRequestStatus;
    preferredDate: string | null;
    preferredTime: string | null;
    createdAt: string;
  }[];
  jobs: {
    id: string;
    requestId: string;
    title: string;
    status: JobStatus;
    scheduledStart: string | null;
    scheduledEnd: string | null;
    completedAt: string | null;
    feedbackSubmitted: boolean;
  }[];
  invoices: {
    id: string;
    invoiceNumber: string;
    status: InvoiceStatus;
    subtotal: string;
    discount: string;
    tax: string;
    total: string;
    amountPaid: string;
    amountDue: string;
    currency: string;
    issuedAt: string | null;
    dueAt: string | null;
    items: {
      description: string;
      quantity: string;
      unitPrice: string;
      amount: string;
    }[];
  }[];
}

function portalOptions(token: string) {
  return {
    headers: { Authorization: `Bearer ${token}` },
    credentials: "omit" as const,
    cache: "no-store" as const,
  };
}

export function getPortal(token: string, signal?: AbortSignal) {
  return api.get<PortalOverview>("/portal", {
    ...portalOptions(token),
    signal,
  });
}

export function submitPortalRequest(token: string, body: PortalRequestInput) {
  return api.post<{ id: string }>(
    "/portal/requests",
    body,
    portalOptions(token),
  );
}

export function submitPortalFeedback(
  token: string,
  jobId: string,
  body: { rating: number; comment?: string },
) {
  return api.post<{ id: string }>(
    `/portal/jobs/${encodeURIComponent(jobId)}/feedback`,
    body,
    portalOptions(token),
  );
}

export interface PortalAccessDetails {
  links: {
    id: string;
    expiresAt: string;
    revokedAt: string | null;
    createdAt: string;
  }[];
  feedback: {
    id: string;
    jobId: string;
    rating: number;
    comment: string | null;
    createdAt: string;
    title: string;
  }[];
}
const accessPath = (customerId: string) =>
  `/customers/${encodeURIComponent(customerId)}/portal-links`;
export function listPortalLinks(org: string, customerId: string) {
  return api.get<PortalAccessDetails>(accessPath(customerId), {
    headers: organizationHeaders(org),
    cache: "no-store",
  });
}
export function createPortalLink(
  org: string,
  customerId: string,
  expiresInDays: number,
) {
  return api.post<{ id: string; url: string; expiresAt: string }>(
    accessPath(customerId),
    { expiresInDays },
    { headers: organizationHeaders(org), cache: "no-store" },
  );
}
export function revokePortalLink(org: string, customerId: string, id: string) {
  return api.delete<{ id: string }>(
    `${accessPath(customerId)}/${encodeURIComponent(id)}`,
    { headers: organizationHeaders(org), cache: "no-store" },
  );
}
