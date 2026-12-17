"use client";

import { useCallback, useEffect, useState } from "react";
import { Star, Lock, CheckCircle2 } from "lucide-react";

interface Peer {
  userId: string;
  fullName: string;
}

interface SubmittedRating {
  rateeId: string;
  reliability: number;
  communication: number;
  punctuality: number;
  overall: number;
  note: string | null;
}

interface RevealedRating {
  id: string;
  rater: { id: string; fullName: string };
  ratee: { id: string; fullName: string };
  reliability: number;
  communication: number;
  punctuality: number;
  overall: number;
  note: string | null;
  submittedAt: string;
}

interface RatingsTabProps {
  tripId: string;
  tripStatus: string;
}

export default function RatingsTab({ tripId, tripStatus }: RatingsTabProps) {
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(false);
  const [windowOpen, setWindowOpen] = useState(false);
  const [windowEndsAt, setWindowEndsAt] = useState<string | null>(null);
  const [totalSubmitted, setTotalSubmitted] = useState(0);
  const [totalRequired, setTotalRequired] = useState(0);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [mySubmitted, setMySubmitted] = useState<SubmittedRating[]>([]);
  const [revealed, setRevealed] = useState<RevealedRating[]>([]);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  const [selectedPeer, setSelectedPeer] = useState("");
  const [reliability, setReliability] = useState(5);
  const [communication, setCommunication] = useState(5);
  const [punctuality, setPunctuality] = useState(5);
  const [overall, setOverall] = useState(5);
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadRatings = useCallback(async () => {
    setError("");
    try {
      const res = await fetch(`/api/trips/${tripId}/ratings`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to load ratings");
      } else {
        setVisible(data.visible);
        setWindowOpen(data.windowOpen);
        setWindowEndsAt(data.windowEndsAt);
        setTotalSubmitted(data.totalSubmitted);
        setTotalRequired(data.totalRequired);
        setPeers(data.peers || []);
        setMySubmitted(data.mySubmittedRatings || []);
        setRevealed(data.revealedRatings || []);
        if (!selectedPeer && data.peers?.length > 0) {
          setSelectedPeer(data.peers[0].userId);
        }
      }
    } catch {
      setError("Network error while loading ratings");
    } finally {
      setLoading(false);
    }
  }, [tripId, selectedPeer]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/trips/${tripId}/ratings`, { signal: controller.signal })
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!ok) {
          setError(data.error || "Unable to load ratings");
        } else {
          setVisible(data.visible);
          setWindowOpen(data.windowOpen);
          setWindowEndsAt(data.windowEndsAt);
          setTotalSubmitted(data.totalSubmitted);
          setTotalRequired(data.totalRequired);
          setPeers(data.peers || []);
          setMySubmitted(data.mySubmittedRatings || []);
          setRevealed(data.revealedRatings || []);
          if (data.peers?.length > 0) {
            setSelectedPeer((prev) => prev || data.peers[0].userId);
          }
        }
        setLoading(false);
      })
      .catch((err) => {
        if (err?.name !== "AbortError") {
          setError("Network error while loading ratings");
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [tripId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer) return;
    setError("");
    setFeedback("");
    setSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rateeId: selectedPeer,
          reliability,
          communication,
          punctuality,
          overall,
          note: note.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save rating");
      } else {
        setFeedback(
          data.visible
            ? "Rating saved! All ratings are now visible."
            : "Rating saved privately. It will reveal once all members submit or the 7-day window closes."
        );
        setNote("");
        await loadRatings();
      }
    } catch {
      setError("Network error while saving rating");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center text-sm text-stone-500">
        Loading ratings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-stone-200 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-lg font-bold text-stone-900">
              Post-Trip Peer Ratings
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Blind 7-day window: ratings stay hidden until all members submit
              or the window closes.
            </p>
          </div>
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
            {totalSubmitted} / {totalRequired} submitted
          </span>
        </div>

        {!visible && (
          <div className="mb-4 rounded-2xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 flex items-center gap-2">
            <Lock size={14} className="shrink-0" />
            <span>
              Ratings are currently blind to prevent retaliation.
              {windowEndsAt
                ? ` Window closes ${new Date(windowEndsAt).toLocaleString("en-GB")}.`
                : ""}
            </span>
          </div>
        )}

        {error && (
          <div className="mb-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
            {error}
          </div>
        )}
        {feedback && (
          <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
            {feedback}
          </div>
        )}

        {tripStatus !== "completed" ? (
          <p className="text-sm text-stone-500">
            Peer ratings open once the trip is marked <strong>completed</strong>.
          </p>
        ) : !windowOpen ? (
          <p className="text-sm text-stone-500">
            The 7-day post-trip rating window has closed.
          </p>
        ) : peers.length === 0 ? (
          <p className="text-sm text-stone-500">
            No other active members to rate on this trip.
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Member to Rate
              </label>
              <select
                value={selectedPeer}
                onChange={(e) => setSelectedPeer(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
              >
                {peers.map((p) => {
                  const done = mySubmitted.some((r) => r.rateeId === p.userId);
                  return (
                    <option key={p.userId} value={p.userId}>
                      {p.fullName} {done ? "(Rated — update)" : ""}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Reliability", value: reliability, set: setReliability },
                {
                  label: "Communication",
                  value: communication,
                  set: setCommunication,
                },
                { label: "Punctuality", value: punctuality, set: setPunctuality },
                { label: "Overall", value: overall, set: setOverall },
              ].map((field) => (
                <div key={field.label}>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    {field.label}
                  </label>
                  <select
                    value={field.value}
                    onChange={(e) => field.set(Number(e.target.value))}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm bg-white"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} ★
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Short note (optional)
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Share constructive feedback about traveling together..."
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1d4f86] text-white text-sm font-bold hover:bg-[#173d68] disabled:opacity-50"
            >
              <Star size={14} />
              {submitting ? "Saving..." : "Submit Blind Rating"}
            </button>
          </form>
        )}
      </div>

      {visible && revealed.length > 0 && (
        <div className="bg-white rounded-3xl border border-stone-200 p-6 space-y-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-700" />
            <h3 className="text-base font-bold text-stone-900">
              Revealed Ratings ({revealed.length})
            </h3>
          </div>
          <div className="divide-y divide-stone-100">
            {revealed.map((r) => (
              <div key={r.id} className="py-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-stone-900">
                    {r.rater.fullName} rated {r.ratee.fullName}
                  </p>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                    Overall {r.overall} ★
                  </span>
                </div>
                <p className="text-xs text-stone-500 mt-1">
                  Reliability {r.reliability}/5 · Communication{" "}
                  {r.communication}/5 · Punctuality {r.punctuality}/5
                </p>
                {r.note && (
                  <p className="text-xs text-stone-700 mt-1.5 italic">
                    &ldquo;{r.note}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
