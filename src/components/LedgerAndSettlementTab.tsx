"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Clock,
  Receipt,
  ShieldAlert,
  RotateCcw,
  Plus,
} from "lucide-react";
import ReportModal from "./ReportModal";
import type { WorkspaceLineItem } from "./PlanAndCostsTab";

interface NoticeEventItem {
  id: string;
  eventType: string;
  note: string | null;
  createdAt: string;
  actor: { id: string; fullName: string } | null;
}

interface PaymentNoticeItem {
  id: string;
  noticeType: "expense" | "settlement";
  payerId: string;
  recipientId: string | null;
  amount: number;
  currency: string;
  paidAt: string;
  evidenceType: string;
  transactionId: string | null;
  receiptUrl: string | null;
  note: string | null;
  status: string;
  deadlineAt: string;
  payer: { id: string; fullName: string };
  recipient: { id: string; fullName: string } | null;
  lineItemPayments: Array<{
    id: string;
    lineItemId: string;
    allocatedAmount: number;
    lineItem: { id: string; title: string };
  }>;
  events: NoticeEventItem[];
}

interface NetBalance {
  userId: string;
  fullName: string;
  paid: number;
  share: number;
  net: number;
}

interface SettlementTransfer {
  fromUserId: string;
  toUserId: string;
  fromName: string;
  toName: string;
  amount: number;
}

interface LedgerAndSettlementTabProps {
  tripId: string;
  tripStatus: string;
  hostId: string;
  currentUserId: string;
  viewerRole: string | null;
  lineItems: WorkspaceLineItem[];
  onRefreshTrip: () => Promise<void>;
}

const STATUS_BADGE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  acknowledged: "bg-emerald-50 text-emerald-800 border-emerald-200",
  disputed: "bg-rose-50 text-rose-800 border-rose-200",
  resolved: "bg-sky-50 text-sky-800 border-sky-200",
  unresolved_recorded: "bg-stone-100 text-stone-700 border-stone-300",
  withdrawn: "bg-stone-50 text-stone-500 border-stone-200",
};

export default function LedgerAndSettlementTab({
  tripId,
  tripStatus,
  hostId,
  currentUserId,
  viewerRole,
  lineItems,
  onRefreshTrip,
}: LedgerAndSettlementTabProps) {
  const [notices, setNotices] = useState<PaymentNoticeItem[]>([]);
  const [nets, setNets] = useState<NetBalance[]>([]);
  const [transfers, setTransfers] = useState<SettlementTransfer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Expense form state
  const activeLineItems = lineItems.filter((i) =>
    ["approved", "locked"].includes(i.status)
  );
  const [selectedLineItemId, setSelectedLineItemId] = useState(
    activeLineItems[0]?.id || ""
  );
  const [amount, setAmount] = useState("");
  const [transactionId, setTransactionId] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [note, setNote] = useState("");
  const [submittingExpense, setSubmittingExpense] = useState(false);

  // Dispute / Resolve inline state
  const [disputeNoteMap, setDisputeNoteMap] = useState<Record<string, string>>(
    {}
  );
  const [showDisputeFor, setShowDisputeFor] = useState<string | null>(null);
  const [resolveNoteMap, setResolveNoteMap] = useState<Record<string, string>>(
    {}
  );

  const canLogNotices = ["locked", "in_progress", "completed"].includes(
    tripStatus
  );

  const loadData = useCallback(async () => {
    setError("");
    try {
      const [noticesRes, settlementRes] = await Promise.all([
        fetch(`/api/trips/${tripId}/notices`),
        fetch(`/api/trips/${tripId}/settlement`),
      ]);
      const noticesData = await noticesRes.json();
      const settlementData = await settlementRes.json();

      if (noticesRes.ok) {
        setNotices(noticesData.notices || []);
      } else {
        setError(noticesData.error || "Unable to load payment notices");
      }

      if (settlementRes.ok) {
        setNets(settlementData.nets || []);
        setTransfers(settlementData.transfers || []);
      }
    } catch {
      setError("Network error while loading ledger");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch(`/api/trips/${tripId}/notices`, { signal: controller.signal }),
      fetch(`/api/trips/${tripId}/settlement`, { signal: controller.signal }),
    ])
      .then(async ([noticesRes, settlementRes]) => {
        const noticesData = await noticesRes.json();
        const settlementData = await settlementRes.json();
        if (noticesRes.ok) setNotices(noticesData.notices || []);
        else setError(noticesData.error || "Unable to load payment notices");
        if (settlementRes.ok) {
          setNets(settlementData.nets || []);
          setTransfers(settlementData.transfers || []);
        }
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setError("Network error while loading ledger");
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [tripId]);

  const resolvedLineItemId = selectedLineItemId || activeLineItems[0]?.id || "";

  const handleLogExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setFeedback("");

    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      setError("Enter a valid BDT amount greater than 0.");
      return;
    }
    if (!resolvedLineItemId) {
      setError("Select a linked line item to keep the ledger zero-sum.");
      return;
    }

    const evidenceType =
      transactionId.trim() && receiptUrl.trim()
        ? "both"
        : transactionId.trim()
          ? "transaction_id"
          : receiptUrl.trim()
            ? "receipt_image"
            : "none";

    setSubmittingExpense(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/notices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noticeType: "expense",
          amount: numericAmount,
          evidenceType,
          transactionId: transactionId.trim() || undefined,
          receiptUrl: receiptUrl.trim() || undefined,
          note: note.trim() || undefined,
          lineItemAllocations: [
            { lineItemId: resolvedLineItemId, allocatedAmount: numericAmount },
          ],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to log payment notice");
      } else {
        setFeedback("Expense notice logged and waiting for member acknowledgment.");
        setAmount("");
        setTransactionId("");
        setReceiptUrl("");
        setNote("");
        await Promise.all([loadData(), onRefreshTrip()]);
      }
    } catch {
      setError("Network error while logging expense");
    } finally {
      setSubmittingExpense(false);
    }
  };

  const handleLogSettlement = async (transfer: SettlementTransfer) => {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(`/api/trips/${tripId}/notices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noticeType: "settlement",
          recipientId: transfer.toUserId,
          amount: transfer.amount,
          evidenceType: "none",
          note: `Settlement payment to ${transfer.toName}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to log settlement notice");
      } else {
        setFeedback(
          `Settlement notice sent to ${transfer.toName}. Waiting for their acknowledgment.`
        );
        await loadData();
      }
    } catch {
      setError("Network error while logging settlement");
    }
  };

  const handleEvent = async (
    noticeId: string,
    eventType:
      | "acknowledged"
      | "disputed"
      | "withdrawn"
      | "resolution_upheld"
      | "resolution_rejected",
    eventNote?: string
  ) => {
    setError("");
    setFeedback("");
    try {
      const res = await fetch(
        `/api/trips/${tripId}/notices/${noticeId}/events`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventType, note: eventNote }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Action failed");
      } else {
        setFeedback(`Notice updated (${eventType.replace("_", " ")}).`);
        setShowDisputeFor(null);
        await Promise.all([loadData(), onRefreshTrip()]);
      }
    } catch {
      setError("Network error while updating notice");
    }
  };

  const settledMap = new Map<string, number>();
  for (const n of notices) {
    if (
      n.noticeType === "settlement" &&
      ["acknowledged", "resolved"].includes(n.status) &&
      n.recipientId
    ) {
      const key = `${n.payerId}->${n.recipientId}`;
      settledMap.set(key, (settledMap.get(key) ?? 0) + n.amount);
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-sm text-stone-500">
        Loading ledger and settlement data...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium">
          {error}
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {feedback}
        </div>
      )}

      {/* Who owes whom / Settlement Summary */}
      <section className="bg-white rounded-3xl border border-stone-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-stone-900">
              Balances & Settlement
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Zero-sum greedy minimum-transaction plan based on confirmed notices.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
            Trip status: {tripStatus.replace("_", " ")}
          </span>
        </div>

        {(() => {
          const totalPaid = nets.reduce((sum, n) => sum + n.paid, 0);
          const totalShare = nets.reduce((sum, n) => sum + n.share, 0);
          const outstanding = totalShare - totalPaid;
          return (
            <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-xs">
              <span className="font-semibold text-stone-600">
                Total share <span className="font-black text-stone-900">৳{totalShare.toLocaleString()}</span>
              </span>
              <span className="font-semibold text-stone-600">
                Total paid <span className="font-black text-stone-900">৳{totalPaid.toLocaleString()}</span>
              </span>
              {outstanding > 0 ? (
                <span className="font-bold text-amber-800">
                  Outstanding ৳{outstanding.toLocaleString()}
                </span>
              ) : (
                <span className="font-bold text-emerald-800">Balanced</span>
              )}
              {outstanding > 0 && (
                <span className="text-stone-500">
                  Only acknowledged expenses count as paid; disputed or unlogged items stay outstanding.
                </span>
              )}
            </div>
          );
        })()}

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
          {nets.map((n) => (
            <div
              key={n.userId}
              className="rounded-2xl border border-stone-200 p-4 bg-stone-50/50"
            >
              <div className="font-bold text-sm text-stone-900">
                {n.fullName}
                {n.userId === currentUserId && (
                  <span className="ml-1.5 text-[10px] uppercase tracking-wider text-stone-500">
                    (You)
                  </span>
                )}
              </div>
              <div className="flex justify-between text-xs text-stone-600 mt-2">
                <span>Paid: ৳{n.paid.toLocaleString()}</span>
                <span>Share: ৳{n.share.toLocaleString()}</span>
              </div>
              <div
                className={`mt-2 text-sm font-bold ${
                  n.net > 0
                    ? "text-emerald-700"
                    : n.net < 0
                      ? "text-rose-700"
                      : "text-stone-600"
                }`}
              >
                {n.net > 0
                  ? `Owed ৳${n.net.toLocaleString()}`
                  : n.net < 0
                    ? `Owes ৳${Math.abs(n.net).toLocaleString()}`
                    : "Settled (৳0)"}
              </div>
            </div>
          ))}
        </div>

        {transfers.length === 0 ? (
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800 font-medium flex items-center gap-2">
            <CheckCircle2 size={16} /> Everything is currently balanced.
          </div>
        ) : (
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Minimum Transfers
            </h3>
            {transfers.map((t, idx) => {
              const paidAlready =
                settledMap.get(`${t.fromUserId}->${t.toUserId}`) ?? 0;
              const remaining = Math.max(0, t.amount - paidAlready);
              const isDebtor = t.fromUserId === currentUserId;
              return (
                <div
                  key={`${t.fromUserId}-${t.toUserId}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 p-3.5"
                >
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-stone-900">
                      {t.fromName}
                    </span>
                    <ArrowRight size={14} className="text-stone-400" />
                    <span className="font-bold text-stone-900">{t.toName}</span>
                    <span className="ml-2 font-extrabold text-[#1d4f86]">
                      ৳{t.amount.toLocaleString()}
                    </span>
                    {paidAlready > 0 && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        ৳{paidAlready.toLocaleString()} confirmed
                      </span>
                    )}
                  </div>
                  {isDebtor && canLogNotices && remaining > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        handleLogSettlement({ ...t, amount: remaining })
                      }
                      className="px-3.5 py-1.5 rounded-xl bg-[#1d4f86] text-white text-xs font-bold hover:bg-[#173d68]"
                    >
                      I paid {t.toName} (৳{remaining.toLocaleString()})
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Log Expense Form */}
      <section className="bg-white rounded-3xl border border-stone-200 p-6">
        <div className="flex items-center gap-2 mb-3">
          <Receipt size={18} className="text-[#1d4f86]" />
          <h2 className="text-lg font-bold text-stone-900">
            Log an Expense Notice
          </h2>
        </div>

        {!canLogNotices ? (
          <p className="text-sm text-stone-500">
            Payment notices open once the trip is <strong>locked</strong>,{" "}
            <strong>in progress</strong>, or <strong>completed</strong>.
          </p>
        ) : activeLineItems.length === 0 ? (
          <p className="text-sm text-stone-500">
            No approved/locked line items available to link yet.
          </p>
        ) : (
          <form onSubmit={handleLogExpense} className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Linked Line Item
              </label>
              <select
                value={resolvedLineItemId}
                onChange={(e) => setSelectedLineItemId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
              >
                {activeLineItems.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} (Est. ৳
                    {Number(item.estimatedTotal).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Amount Paid (BDT)
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="e.g. 6000"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                bKash / Nagad / Bank TrxID (optional)
              </label>
              <input
                type="text"
                value={transactionId}
                onChange={(e) => setTransactionId(e.target.value)}
                placeholder="e.g. BKA9281726"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Receipt Image URL (optional)
              </label>
              <input
                type="url"
                value={receiptUrl}
                onChange={(e) => setReceiptUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Note (optional)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Paid advance deposit for resort rooms"
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                disabled={submittingExpense}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1d4f86] text-white text-sm font-bold hover:bg-[#173d68] disabled:opacity-50"
              >
                <Plus size={15} />
                {submittingExpense ? "Logging..." : "Submit Expense Notice"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Notices Feed */}
      <section className="bg-white rounded-3xl border border-stone-200 p-6">
        <h2 className="text-lg font-bold text-stone-900 mb-4">
          Payment Notices & Audit Trail ({notices.length})
        </h2>

        {notices.length === 0 ? (
          <p className="text-sm text-stone-500">
            No payment notices logged yet.
          </p>
        ) : (
          <div className="space-y-4">
            {notices.map((notice) => {
              const isPayer = notice.payerId === currentUserId;
              const alreadyAcked = notice.events.some(
                (e) =>
                  e.eventType === "acknowledged" && e.actor?.id === currentUserId
              );
              const escalated = notice.events.some(
                (e) => e.eventType === "dispute_escalated"
              );
              const disputerId = notice.events.find(
                (e) => e.eventType === "disputed"
              )?.actor?.id;

              const canAck =
                notice.status === "pending" &&
                !isPayer &&
                !alreadyAcked &&
                (notice.noticeType !== "settlement" ||
                  notice.recipientId === currentUserId);

              const canDispute = notice.status === "pending" && !isPayer;
              const canWithdraw = notice.status === "pending" && isPayer;
              const canResolveLocal =
                notice.status === "disputed" &&
                ["host", "moderator"].includes(viewerRole || "") &&
                !isPayer &&
                disputerId !== currentUserId &&
                notice.payerId !== hostId &&
                disputerId !== hostId;

              return (
                <div
                  key={notice.id}
                  className="rounded-2xl border border-stone-200 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-stone-100 text-stone-700">
                          {notice.noticeType}
                        </span>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                            STATUS_BADGE[notice.status] ||
                            "bg-stone-100 text-stone-700 border-stone-200"
                          }`}
                        >
                          {notice.status.replace("_", " ")}
                        </span>
                        {escalated && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                            <ShieldAlert size={12} /> Escalated to Admin
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-stone-900 mt-1.5">
                        {notice.payer.fullName}
                        {notice.noticeType === "settlement" &&
                        notice.recipient
                          ? ` paid ${notice.recipient.fullName}`
                          : " paid"}{" "}
                        <span className="text-[#1d4f86]">
                          ৳{notice.amount.toLocaleString()}
                        </span>
                      </p>
                      {notice.lineItemPayments.length > 0 && (
                        <p className="text-xs text-stone-500 mt-0.5">
                          Linked:{" "}
                          {notice.lineItemPayments
                            .map(
                              (lip) =>
                                `${lip.lineItem.title} (৳${lip.allocatedAmount.toLocaleString()})`
                            )
                            .join(", ")}
                        </p>
                      )}
                      {notice.transactionId && (
                        <p className="text-xs text-stone-600 mt-0.5 font-mono">
                          TrxID: {notice.transactionId}
                        </p>
                      )}
                      {notice.receiptUrl && (
                        <a
                          href={notice.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-[#1d4f86] underline mt-0.5 inline-block"
                        >
                          View Receipt
                        </a>
                      )}
                      {notice.note && (
                        <p className="text-xs text-stone-600 mt-1">
                          {notice.note}
                        </p>
                      )}
                    </div>

                    <div className="text-right space-y-1">
                      <div className="flex items-center justify-end gap-1 text-[11px] text-stone-500">
                        <Clock size={12} />
                        Due{" "}
                        {new Date(notice.deadlineAt).toLocaleString("en-GB", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                      <ReportModal
                        targetType="payment_notice"
                        targetId={notice.id}
                        targetLabel={`${notice.payer.fullName} — ৳${notice.amount.toLocaleString()}`}
                        compact
                      />
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-2">
                    {canAck && (
                      <button
                        type="button"
                        onClick={() => handleEvent(notice.id, "acknowledged")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800"
                      >
                        <CheckCircle2 size={13} /> Acknowledge
                      </button>
                    )}
                    {canDispute && (
                      <button
                        type="button"
                        onClick={() =>
                          setShowDisputeFor(
                            showDisputeFor === notice.id ? null : notice.id
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-bold hover:bg-rose-100"
                      >
                        <AlertTriangle size={13} /> Dispute
                      </button>
                    )}
                    {canWithdraw && (
                      <button
                        type="button"
                        onClick={() => handleEvent(notice.id, "withdrawn")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-stone-700 text-xs font-bold hover:bg-stone-100"
                      >
                        <RotateCcw size={13} /> Withdraw
                      </button>
                    )}
                  </div>

                  {showDisputeFor === notice.id && (
                    <div className="rounded-xl bg-rose-50/60 border border-rose-200 p-3 space-y-2">
                      <input
                        type="text"
                        value={disputeNoteMap[notice.id] || ""}
                        onChange={(e) =>
                          setDisputeNoteMap((prev) => ({
                            ...prev,
                            [notice.id]: e.target.value,
                          }))
                        }
                        placeholder="Required: explain why you are disputing this notice..."
                        className="w-full rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleEvent(
                            notice.id,
                            "disputed",
                            disputeNoteMap[notice.id]
                          )
                        }
                        className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800"
                      >
                        Submit Dispute
                      </button>
                    </div>
                  )}

                  {canResolveLocal && (
                    <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 space-y-2">
                      <p className="text-xs font-bold text-sky-900">
                        Uninvolved Host/Mod Dispute Resolution
                      </p>
                      <input
                        type="text"
                        value={resolveNoteMap[notice.id] || ""}
                        onChange={(e) =>
                          setResolveNoteMap((prev) => ({
                            ...prev,
                            [notice.id]: e.target.value,
                          }))
                        }
                        placeholder="Resolution note (optional)"
                        className="w-full rounded-lg border border-sky-300 bg-white px-3 py-1.5 text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleEvent(
                              notice.id,
                              "resolution_upheld",
                              resolveNoteMap[notice.id]
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-bold"
                        >
                          Uphold Payment
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleEvent(
                              notice.id,
                              "resolution_rejected",
                              resolveNoteMap[notice.id]
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold"
                        >
                          Reject Payment
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Event Timeline */}
                  <div className="border-t border-stone-100 pt-2.5 space-y-1">
                    {notice.events.map((ev) => (
                      <div
                        key={ev.id}
                        className="text-[11px] text-stone-500 flex flex-wrap items-center gap-1.5"
                      >
                        <span className="font-bold text-stone-700">
                          {ev.eventType.replace(/_/g, " ")}
                        </span>
                        <span>by {ev.actor?.fullName || "System"}</span>
                        <span>·</span>
                        <span>
                          {new Date(ev.createdAt).toLocaleString("en-GB", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {ev.note && (
                          <span className="text-stone-600 italic">
                            — &ldquo;{ev.note}&rdquo;
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
