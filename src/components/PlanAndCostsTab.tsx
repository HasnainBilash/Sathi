"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Plus,
  History,
  MessageSquare,
  Check,
  X,
  Edit3,
  Trash2,
} from "lucide-react";

interface LineItemComment {
  id: string;
  body: string;
  createdAt: string;
  user: { id: string; fullName: string };
}

interface LineItemParticipation {
  userId: string;
  mode: "share" | "individual";
  individualBudget: number | string | null;
}

export interface WorkspaceLineItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  dayNumber: number | null;
  estimatedTotal: number;
  status: string;
  version: number;
  participations: LineItemParticipation[];
  comments?: LineItemComment[];
}

export interface WorkspaceAddRequest {
  id: string;
  lineItemId: string | null;
  payload: {
    title: string;
    category: string;
    estimatedTotal: number;
    description?: string | null;
  };
  requester: { id: string; fullName: string };
}

interface CostsData {
  totalPlanCost: number;
  groupSavings: number;
  byUser: Record<
    string,
    {
      userId: string;
      fullName: string;
      totalShare: number;
      individualCostIfAlone: number;
      savings: number;
    }
  >;
  nextMembersProjection: {
    addedPeople: number;
    currentAvgShare: number;
    projectedAvgShare: number;
  } | null;
  itemBreakdowns: Array<{
    lineItemId: string;
    effectiveTotal: number;
    sharerCount: number;
    sharesByUser: Record<string, number>;
    hasOddTakaRounding: boolean;
  }>;
}

interface Props {
  tripId: string;
  tripStatus: string;
  currentUserId: string;
  viewerRole: string | null;
  lineItems: WorkspaceLineItem[];
  addRequests: WorkspaceAddRequest[];
  onRefresh: () => Promise<void>;
}

export default function PlanAndCostsTab({
  tripId,
  tripStatus,
  currentUserId,
  viewerRole,
  lineItems,
  addRequests,
  onRefresh,
}: Props) {
  const isHostOrMod = viewerRole === "host" || viewerRole === "moderator";
  const canVote = ["draft", "published", "forming"].includes(tripStatus);

  const [costs, setCosts] = useState<CostsData | null>(null);
  const [msg, setMsg] = useState("");

  // Add / Propose form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCategory, setNewCategory] = useState("transport");
  const [newTotal, setNewTotal] = useState("");

  // Edit form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTotal, setEditTotal] = useState("");

  // History modal/drawer
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [historyRows, setHistoryRows] = useState<
    Array<{
      id: string;
      version: number;
      title: string;
      estimatedTotal: number;
      status: string;
      createdAt: string;
      creator: { fullName: string };
    }>
  >([]);

  // Individual budget inputs & comments
  const [indBudgets, setIndBudgets] = useState<Record<string, string>>({});
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  const loadCosts = useCallback(async () => {
    const res = await fetch(`/api/trips/${tripId}/costs`);
    if (res.ok) {
      const data = await res.json();
      setCosts(data.costs);
    }
  }, [tripId]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/trips/${tripId}/costs`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.costs) setCosts(data.costs);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [tripId, lineItems]);

  const handleVote = async (
    itemId: string,
    mode: "share" | "individual"
  ) => {
    setMsg("");
    const budget = Number(indBudgets[itemId] ?? 0);
    const res = await fetch(`/api/trips/${tripId}/line-items/${itemId}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        individualBudget: mode === "individual" ? budget : undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to save vote");
      return;
    }
    await onRefresh();
    await loadCosts();
  };

  const handleCreateOrPropose = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const endpoint = isHostOrMod
      ? `/api/trips/${tripId}/line-items`
      : `/api/trips/${tripId}/add-requests`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        category: newCategory,
        estimatedTotal: Number(newTotal),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed");
      return;
    }
    setNewTitle("");
    setNewTotal("");
    setShowAddForm(false);
    setMsg(isHostOrMod ? "Line item added." : "Add-request sent to host/moderators.");
    await onRefresh();
  };

  const handleSaveEdit = async (itemId: string) => {
    setMsg("");
    const res = await fetch(`/api/trips/${tripId}/line-items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: editTitle,
        estimatedTotal: Number(editTotal),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Edit failed");
      return;
    }
    setEditingId(null);
    setMsg("Line item updated (new version created).");
    await onRefresh();
  };

  const handleDeleteItem = async (itemId: string) => {
    const res = await fetch(`/api/trips/${tripId}/line-items/${itemId}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await onRefresh();
    }
  };

  const handleOpenHistory = async (itemId: string) => {
    if (historyItemId === itemId) {
      setHistoryItemId(null);
      return;
    }
    const res = await fetch(`/api/trips/${tripId}/line-items/${itemId}/history`);
    if (res.ok) {
      const data = await res.json();
      setHistoryRows(data.history || []);
      setHistoryItemId(itemId);
    }
  };

  const handleComment = async (itemId: string) => {
    const body = commentText[itemId]?.trim();
    if (!body) return;
    const res = await fetch(`/api/trips/${tripId}/line-items/${itemId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (res.ok) {
      setCommentText({ ...commentText, [itemId]: "" });
      await onRefresh();
    }
  };

  const handleRespondAddReq = async (
    reqId: string,
    decision: "approve" | "reject"
  ) => {
    const res = await fetch(`/api/trips/${tripId}/add-requests/${reqId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      setMsg(`Add-request ${decision}d.`);
      await onRefresh();
    }
  };

  const myCost = costs?.byUser[currentUserId];

  return (
    <div className="space-y-6">
      {/* Simple Savings Card (2 numbers + 1 sentence, per Design Brief) */}
      {costs && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Your Savings
              </p>
              <p className="text-2xl font-black text-emerald-950 mt-0.5">
                ৳{(myCost?.savings ?? 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-emerald-700">vs. traveling solo</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Group Savings
              </p>
              <p className="text-2xl font-black text-emerald-950 mt-0.5">
                ৳{costs.groupSavings.toLocaleString()}
              </p>
              <p className="text-[11px] text-emerald-700">total saved together</p>
            </div>
          </div>
          {costs.nextMembersProjection && (
            <p className="mt-3 pt-3 border-t border-emerald-200/70 text-xs font-medium text-emerald-900">
              If {costs.nextMembersProjection.addedPeople} more people join, each
              person&apos;s share drops from ৳
              {costs.nextMembersProjection.currentAvgShare.toLocaleString()} to ৳
              {costs.nextMembersProjection.projectedAvgShare.toLocaleString()}.
            </p>
          )}
        </div>
      )}

      {msg && (
        <div className="bg-stone-900 text-white px-4 py-2.5 rounded-xl text-xs font-medium">
          {msg}
        </div>
      )}

      {/* Line Items Card */}
      <div className="bg-white rounded-3xl border border-stone-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-stone-900">
            Collaborative Plan &amp; Participation ({lineItems.length})
          </h2>
          {canVote && (
            <button
              onClick={() => setShowAddForm(!showAddForm)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#155e39] text-white text-xs font-bold"
            >
              <Plus size={14} /> {isHostOrMod ? "Add Line Item" : "Propose Item"}
            </button>
          )}
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateOrPropose}
            className="mb-5 p-4 rounded-2xl bg-stone-50 border border-stone-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5"
          >
            <input
              type="text"
              required
              placeholder="Title (e.g. Boat to Tanguar Haor)"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="sm:col-span-5 px-3 py-2 rounded-xl border border-stone-200 text-xs bg-white"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="sm:col-span-3 px-3 py-2 rounded-xl border border-stone-200 text-xs bg-white"
            >
              <option value="transport">Transport</option>
              <option value="accommodation">Stay</option>
              <option value="food">Food</option>
              <option value="activity">Activity</option>
              <option value="other">Other</option>
            </select>
            <input
              type="number"
              required
              placeholder="৳ Total"
              value={newTotal}
              onChange={(e) => setNewTotal(e.target.value)}
              className="sm:col-span-2 px-3 py-2 rounded-xl border border-stone-200 text-xs bg-white"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 rounded-xl bg-stone-900 text-white text-xs font-bold"
            >
              {isHostOrMod ? "Save" : "Propose"}
            </button>
          </form>
        )}

        <div className="divide-y divide-stone-100">
          {lineItems.map((item) => {
            const myVote = item.participations.find(
              (p) => p.userId === currentUserId
            );
            const breakdown = costs?.itemBreakdowns.find(
              (b) => b.lineItemId === item.id
            );
            const myShare = breakdown?.sharesByUser[currentUserId];

            return (
              <div key={item.id} className="py-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-stone-900">
                        {item.title}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 text-[10px] font-bold">
                        v{item.version}
                      </span>
                      {!myVote && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                          Vote Needed
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {item.category} · Total: ৳{item.estimatedTotal.toLocaleString()}
                      {myShare !== undefined && (
                        <span className="font-bold text-emerald-700 ml-2">
                          · Your share: ৳{myShare.toLocaleString()}
                        </span>
                      )}
                      {breakdown?.hasOddTakaRounding && (
                        <span className="text-[11px] text-stone-400 ml-1">
                          (odd ৳1 assigned to earliest-joined)
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleOpenHistory(item.id)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500 hover:text-stone-900"
                    >
                      <History size={13} /> History
                    </button>
                    {isHostOrMod && canVote && (
                      <>
                        <button
                          onClick={() => {
                            setEditingId(item.id);
                            setEditTitle(item.title);
                            setEditTotal(String(item.estimatedTotal));
                          }}
                          className="text-stone-500 hover:text-[#155e39]"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="text-stone-400 hover:text-rose-600"
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Edit */}
                {editingId === item.id && (
                  <div className="flex flex-wrap gap-2 bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-stone-200 text-xs bg-white"
                    />
                    <input
                      type="number"
                      value={editTotal}
                      onChange={(e) => setEditTotal(e.target.value)}
                      className="w-28 px-3 py-1.5 rounded-lg border border-stone-200 text-xs bg-white"
                    />
                    <button
                      onClick={() => handleSaveEdit(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#155e39] text-white text-xs font-bold"
                    >
                      Save v{item.version + 1}
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg border border-stone-200 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* Version History Drawer */}
                {historyItemId === item.id && (
                  <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 text-xs space-y-1.5">
                    <p className="font-bold text-stone-700">Edit History</p>
                    {historyRows.map((h) => (
                      <div key={h.id} className="flex justify-between text-stone-600">
                        <span>
                          v{h.version}: {h.title} (৳{h.estimatedTotal.toLocaleString()}) by{" "}
                          {h.creator.fullName}
                        </span>
                        <span className="text-stone-400">
                          {new Date(h.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Share / Individual Vote Controls */}
                {canVote && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleVote(item.id, "share")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                        myVote?.mode === "share"
                          ? "bg-[#155e39] text-white border-[#155e39]"
                          : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                      }`}
                    >
                      Share Evenly
                    </button>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        placeholder="৳ Own budget"
                        value={
                          indBudgets[item.id] ??
                          (myVote?.individualBudget
                            ? String(myVote.individualBudget)
                            : "")
                        }
                        onChange={(e) =>
                          setIndBudgets({
                            ...indBudgets,
                            [item.id]: e.target.value,
                          })
                        }
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs"
                      />
                      <button
                        onClick={() => handleVote(item.id, "individual")}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                          myVote?.mode === "individual"
                            ? "bg-stone-900 text-white border-stone-900"
                            : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
                        }`}
                      >
                        Individual
                      </button>
                    </div>
                  </div>
                )}

                {/* Comments */}
                <div className="pl-3 border-l-2 border-stone-100 space-y-1.5">
                  {item.comments?.map((c) => (
                    <p key={c.id} className="text-xs text-stone-600">
                      <span className="font-bold text-stone-800">
                        {c.user.fullName}:
                      </span>{" "}
                      {c.body}
                    </p>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      placeholder="Comment on this item..."
                      value={commentText[item.id] || ""}
                      onChange={(e) =>
                        setCommentText({
                          ...commentText,
                          [item.id]: e.target.value,
                        })
                      }
                      className="flex-1 px-3 py-1 rounded-lg border border-stone-200 text-xs"
                    />
                    <button
                      onClick={() => handleComment(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-700"
                    >
                      <MessageSquare size={12} /> Post
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Member Add-Requests Queue (Host/Mod Approve/Reject) */}
      {addRequests.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200 p-6">
          <h3 className="text-sm font-bold text-stone-900 mb-3">
            Pending Add-Requests ({addRequests.length})
          </h3>
          <div className="space-y-3">
            {addRequests.map((ar) => (
              <div
                key={ar.id}
                className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3"
              >
                <div>
                  <p className="text-xs font-bold text-stone-900">
                    {ar.payload.title} — ৳
                    {Number(ar.payload.estimatedTotal).toLocaleString()}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Proposed by {ar.requester.fullName} ({ar.payload.category})
                  </p>
                </div>
                {isHostOrMod && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleRespondAddReq(ar.id, "reject")}
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-700 bg-white"
                    >
                      <X size={14} />
                    </button>
                    <button
                      onClick={() => handleRespondAddReq(ar.id, "approve")}
                      className="p-1.5 rounded-lg bg-[#155e39] text-white"
                    >
                      <Check size={14} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-Member Cost Summary */}
      {costs && (
        <div className="bg-white rounded-3xl border border-stone-200 p-6">
          <h3 className="text-sm font-bold text-stone-900 mb-3">
            Per-Member Cost Breakdown (Total Plan: ৳
            {costs.totalPlanCost.toLocaleString()})
          </h3>
          <div className="divide-y divide-stone-100">
            {Object.values(costs.byUser).map((u) => (
              <div key={u.userId} className="py-2.5 flex justify-between text-xs">
                <span className="font-semibold text-stone-800">{u.fullName}</span>
                <span className="font-bold text-stone-900">
                  ৳{u.totalShare.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
