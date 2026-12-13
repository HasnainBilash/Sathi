import type { TripStatus } from "@prisma/client";

export type TripAction = "publish" | "lock" | "start" | "complete" | "cancel";

export interface TransitionContext {
  currentStatus: TripStatus;
  hostVerified: boolean;
  hasValidDates: boolean;
  lineItemCount: number;
  unvotedPairsCount: number;
  hasAcknowledgedPayments: boolean;
  cancellationReason?: string;
}

export interface TransitionValidationResult {
  ok: boolean;
  nextStatus?: TripStatus;
  code?: string;
  error?: string;
  requiresSettlement?: boolean;
}

export function validateTripTransition(
  action: TripAction,
  ctx: TransitionContext
): TransitionValidationResult {
  switch (action) {
    case "publish": {
      if (ctx.currentStatus !== "draft") {
        return {
          ok: false,
          code: "INVALID_STATE",
          error: "Only draft trips can be published",
        };
      }
      if (!ctx.hostVerified) {
        return {
          ok: false,
          code: "KYC_REQUIRED",
          error: "Host must be KYC verified to publish",
        };
      }
      if (!ctx.hasValidDates) {
        return {
          ok: false,
          code: "INVALID_DATES",
          error: "Trip start date must be on or before end date",
        };
      }
      if (ctx.lineItemCount < 1) {
        return {
          ok: false,
          code: "NO_LINE_ITEMS",
          error: "Add at least 1 line item before publishing",
        };
      }
      return { ok: true, nextStatus: "published" };
    }

    case "lock": {
      if (ctx.currentStatus !== "forming" && ctx.currentStatus !== "published") {
        return {
          ok: false,
          code: "INVALID_STATE",
          error: "Only published or forming trips can be locked",
        };
      }
      if (ctx.unvotedPairsCount > 0) {
        return {
          ok: false,
          code: "UNVOTED_ITEMS_DEADLOCK",
          error:
            "All active members must vote on every approved line item before locking",
        };
      }
      return { ok: true, nextStatus: "locked" };
    }

    case "start": {
      if (ctx.currentStatus !== "locked") {
        return {
          ok: false,
          code: "INVALID_STATE",
          error: "Trip must be locked before starting",
        };
      }
      return { ok: true, nextStatus: "in_progress" };
    }

    case "complete": {
      if (ctx.currentStatus !== "in_progress") {
        return {
          ok: false,
          code: "INVALID_STATE",
          error: "Trip must be in progress before completing",
        };
      }
      return { ok: true, nextStatus: "completed" };
    }

    case "cancel": {
      if (!["published", "forming", "locked"].includes(ctx.currentStatus)) {
        return {
          ok: false,
          code: "INVALID_STATE",
          error: "Trip cannot be cancelled in its current state",
        };
      }
      if (ctx.hasAcknowledgedPayments && !ctx.cancellationReason?.trim()) {
        return {
          ok: false,
          code: "REASON_REQUIRED",
          error:
            "Cancellation reason is required when acknowledged payments exist",
        };
      }
      return {
        ok: true,
        nextStatus: "cancelled",
        requiresSettlement: ctx.hasAcknowledgedPayments,
      };
    }
  }
}

export function canKickMember(
  tripStatus: TripStatus,
  memberHasAcknowledgedNotices: boolean
): { ok: boolean; error?: string } {
  if (!["published", "forming", "locked"].includes(tripStatus)) {
    return {
      ok: false,
      error: "Members can only be kicked in published, forming, or locked states",
    };
  }
  if (tripStatus === "locked" && memberHasAcknowledgedNotices) {
    return {
      ok: false,
      error:
        "Cannot kick a member in locked state who has acknowledged payment notices",
    };
  }
  return { ok: true };
}
