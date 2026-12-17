import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { createHmac } from "crypto";

const prisma = new PrismaClient();

function hashDoc(type: string, number: string) {
  const secret =
    process.env.KYC_HASH_SECRET ??
    "dev-kyc-hash-secret-change-in-production-32bytes";
  return createHmac("sha256", secret)
    .update(`${type.toLowerCase()}:${number.replace(/\s+/g, "").toUpperCase()}`)
    .digest("hex");
}

async function main() {
  console.log("Seeding TripTrust (Sathi) full demo data...");

  // Clean existing tables in dependency order
  await prisma.aiUsageLog.deleteMany();
  await prisma.report.deleteMany();
  await prisma.userReputation.deleteMany();
  await prisma.tripRating.deleteMany();
  await prisma.noticeEvent.deleteMany();
  await prisma.lineItemPayment.deleteMany();
  await prisma.paymentNotice.deleteMany();
  await prisma.addRequest.deleteMany();
  await prisma.lineItemComment.deleteMany();
  await prisma.lineItemParticipation.deleteMany();
  await prisma.lineItem.deleteMany();
  await prisma.joinRequest.deleteMany();
  await prisma.tripMember.deleteMany();
  await prisma.trip.deleteMany();
  await prisma.kycSubmission.deleteMany();
  await prisma.user.deleteMany();

  const userPassword = await bcrypt.hash("sathi123", 10);
  const adminPassword = await bcrypt.hash("admin123", 10);
  const now = new Date();
  const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
  const twoDaysLater = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);

  // ─── Users ─────────────────────────────────────────────────────────
  const tanvir = await prisma.user.create({
    data: {
      fullName: "Tanvir Ahmed",
      email: "tanvir@sathi.travel",
      phone: "+8801711000001",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "free",
    },
  });

  const nusrat = await prisma.user.create({
    data: {
      fullName: "Nusrat Jahan",
      email: "nusrat@sathi.travel",
      phone: "+8801711000002",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "female",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "plus",
    },
  });

  const farhana = await prisma.user.create({
    data: {
      fullName: "Farhana Islam",
      email: "farhana@sathi.travel",
      phone: "+8801711000005",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "female",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "free",
    },
  });

  const sadia = await prisma.user.create({
    data: {
      fullName: "Sadia Islam",
      email: "sadia@sathi.travel",
      phone: "+880****0006",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "female",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "plus",
    },
  });

  const ayesha = await prisma.user.create({
    data: {
      fullName: "Ayesha Khan",
      email: "ayesha@sathi.travel",
      phone: "+880****0007",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "female",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "free",
    },
  });

  const rakib = await prisma.user.create({
    data: {
      fullName: "Rakib Hasan",
      email: "rakib@sathi.travel",
      phone: "+8801711000003",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "unverified",
      subscriptionTier: "free",
    },
  });

  const karim = await prisma.user.create({
    data: {
      fullName: "Karim Uddin",
      email: "karim@sathi.travel",
      phone: "+8801711000004",
      phoneVerifiedAt: now,
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "pending",
      subscriptionTier: "free",
    },
  });

  const admin = await prisma.user.create({
    data: {
      fullName: "Sathi Admin",
      email: "admin@sathi.travel",
      phone: "+8801711000099",
      phoneVerifiedAt: now,
      passwordHash: adminPassword,
      role: "admin",
      gender: "prefer_not_to_say",
      kycStatus: "verified",
      kycVerifiedAt: now,
      subscriptionTier: "pro",
    },
  });

  // ─── KYC Submission (Pending in /admin/kyc) ────────────────────────
  await prisma.kycSubmission.create({
    data: {
      userId: karim.id,
      documentType: "nid",
      documentNumberHash: hashDoc("nid", "1995261234567"),
      documentFrontUrl: "local://sample-nid-front.png",
      documentBackUrl: "local://sample-nid-back.png",
      selfieUrl: "local://sample-selfie.png",
      status: "pending",
    },
  });

  // ─── Trip 1: Sajek Valley (Published + Pending Join Request) ───────
  const sajekTrip = await prisma.trip.create({
    data: {
      hostId: tanvir.id,
      title: "Sajek Valley & Konglak Hill Weekend",
      destination: ["Khagrachari", "Sajek Valley"],
      startDate: new Date("2026-12-22"),
      endDate: new Date("2026-12-24"),
      maxMembers: 8,
      budgetMin: 5500,
      budgetMax: 7000,
      genderPreference: "mixed",
      status: "published",
      joinDeadline: new Date("2026-12-19T18:00:00Z"),
      publishedAt: now,
    },
  });

  await prisma.tripMember.create({
    data: { tripId: sajekTrip.id, userId: tanvir.id, role: "host" },
  });

  await prisma.lineItem.createMany({
    data: [
      {
        tripId: sajekTrip.id,
        title: "Chander Gari (Khagrachari ↔ Sajek)",
        description: "Reserved 4x4 jeep for 2 days",
        category: "transport",
        dayNumber: 1,
        estimatedTotal: 9500,
        status: "approved",
        createdBy: tanvir.id,
        approvedBy: tanvir.id,
      },
      {
        tripId: sajekTrip.id,
        title: "Eco Cottage Stay (2 nights)",
        description: "Shared wooden cottages on Ruilui Para",
        category: "accommodation",
        dayNumber: 1,
        estimatedTotal: 12000,
        status: "approved",
        createdBy: tanvir.id,
        approvedBy: tanvir.id,
      },
    ],
  });

  await prisma.joinRequest.create({
    data: {
      tripId: sajekTrip.id,
      userId: farhana.id,
      introMessage:
        "Hi Tanvir! I've done Bandarban and Sreemangal before. Easygoing traveler, can split jeep and cottage evenly.",
      status: "pending",
    },
  });

  // ─── Trip 2: Cox's Bazar Women-Only (Forming + Versioning + AddReq) ─
  const coxsTrip = await prisma.trip.create({
    data: {
      hostId: nusrat.id,
      title: "Cox's Bazar & Marine Drive Escape",
      destination: ["Cox's Bazar", "Inani Beach"],
      startDate: new Date("2026-12-28"),
      endDate: new Date("2026-12-31"),
      maxMembers: 6,
      budgetMin: 7000,
      budgetMax: 9000,
      genderPreference: "women_only",
      status: "forming",
      joinDeadline: new Date("2026-12-25T18:00:00Z"),
      publishedAt: now,
    },
  });

  await prisma.tripMember.createMany({
    data: [
      {
        tripId: coxsTrip.id,
        userId: nusrat.id,
        role: "host",
        joinedAt: new Date("2026-12-01T10:00:00Z"),
      },
      {
        tripId: coxsTrip.id,
        userId: farhana.id,
        role: "member",
        joinedAt: new Date("2026-12-02T10:00:00Z"),
      },
    ],
  });

  const busV1 = await prisma.lineItem.create({
    data: {
      tripId: coxsTrip.id,
      title: "AC Bus Tickets (Dhaka ↔ Cox's Bazar)",
      description: "Initial estimate before holiday surge",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 12000,
      version: 1,
      status: "superseded",
      createdBy: nusrat.id,
      approvedBy: nusrat.id,
    },
  });

  const busV2 = await prisma.lineItem.create({
    data: {
      tripId: coxsTrip.id,
      title: "AC Bus Tickets (Dhaka ↔ Cox's Bazar)",
      description: "Updated after checking Green Line sleeper rates",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 14400,
      version: 2,
      supersedesId: busV1.id,
      status: "approved",
      createdBy: nusrat.id,
      approvedBy: nusrat.id,
    },
  });

  await prisma.lineItemParticipation.createMany({
    data: [
      { lineItemId: busV2.id, userId: nusrat.id, mode: "share" },
      { lineItemId: busV2.id, userId: farhana.id, mode: "share" },
    ],
  });

  await prisma.lineItemComment.create({
    data: {
      lineItemId: busV2.id,
      userId: farhana.id,
      body: "Green Line night coach from Arambagh works best for me!",
    },
  });

  await prisma.addRequest.create({
    data: {
      tripId: coxsTrip.id,
      requestedBy: farhana.id,
      payload: {
        title: "Sunset Parasailing at Himchari",
        category: "activity",
        dayNumber: 2,
        estimatedTotal: 3000,
        note: "Optional activity — members can vote individual if skipping.",
      },
      status: "pending",
    },
  });

  // ─── Trip 2b: Saint Martin (Published, Women-Only, Pending Request) ─
  const saintMartinTrip = await prisma.trip.create({
    data: {
      hostId: ayesha.id,
      title: "Saint Martin Island Day Trip",
      destination: ["Saint Martin", "Narikara"],
      startDate: new Date("2027-01-10"),
      endDate: new Date("2027-01-11"),
      maxMembers: 6,
      budgetMin: 6000,
      budgetMax: 9000,
      genderPreference: "women_only",
      status: "published",
      joinDeadline: new Date("2027-01-05T18:00:00Z"),
      publishedAt: now,
    },
  });

  await prisma.tripMember.create({
    data: { tripId: saintMartinTrip.id, userId: ayesha.id, role: "host" },
  });

  await prisma.lineItem.create({
    data: {
      tripId: saintMartinTrip.id,
      title: "Saint Martin Ferry (Chattala ↔ Island)",
      description: "Speed ferry for a full-day island trip",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 4000,
      status: "approved",
      createdBy: ayesha.id,
      approvedBy: ayesha.id,
    },
  });

  await prisma.lineItem.create({
    data: {
      tripId: saintMartinTrip.id,
      title: "Beach Day & Snorkeling",
      description: "Guided beach time and gear rental",
      category: "activity",
      dayNumber: 1,
      estimatedTotal: 2500,
      status: "approved",
      createdBy: ayesha.id,
      approvedBy: ayesha.id,
    },
  });

  await prisma.lineItem.create({
    data: {
      tripId: saintMartinTrip.id,
      title: "Island Lunch",
      description: "Group lunch at a beach-side restaurant",
      category: "food",
      dayNumber: 1,
      estimatedTotal: 1800,
      status: "approved",
      createdBy: ayesha.id,
      approvedBy: ayesha.id,
    },
  });

  await prisma.joinRequest.create({
    data: {
      tripId: saintMartinTrip.id,
      userId: sadia.id,
      introMessage:
        "Hi Ayesha! I'm a verified plus member and have done several island day trips. I can split the ferry and lunch evenly.",
      status: "pending",
    },
  });

  // ─── Trip 3: Srimangal (Locked + Full Ledger, Dispute & Settlement) ─
  const srimangalTrip = await prisma.trip.create({
    data: {
      hostId: tanvir.id,
      title: "Srimangal Tea Gardens & Lawachara",
      destination: ["Srimangal", "Lawachara Forest"],
      startDate: new Date("2026-12-16"),
      endDate: new Date("2026-12-18"),
      maxMembers: 5,
      budgetMin: 4500,
      budgetMax: 6000,
      genderPreference: "mixed",
      status: "locked",
      joinDeadline: new Date("2026-12-12T18:00:00Z"),
      publishedAt: new Date("2026-12-01T10:00:00Z"),
      lockedAt: new Date("2026-12-12T19:00:00Z"),
    },
  });

  await prisma.tripMember.createMany({
    data: [
      {
        tripId: srimangalTrip.id,
        userId: tanvir.id,
        role: "host",
        joinedAt: new Date("2026-12-01T08:00:00Z"),
      },
      {
        tripId: srimangalTrip.id,
        userId: nusrat.id,
        role: "moderator",
        joinedAt: new Date("2026-12-02T08:00:00Z"),
      },
      {
        tripId: srimangalTrip.id,
        userId: farhana.id,
        role: "member",
        joinedAt: new Date("2026-12-03T08:00:00Z"),
      },
    ],
  });

  const sResort = await prisma.lineItem.create({
    data: {
      tripId: srimangalTrip.id,
      title: "Tea Estate Cottage (2 nights)",
      category: "accommodation",
      dayNumber: 1,
      estimatedTotal: 9000,
      actualTotal: 9000,
      status: "locked",
      createdBy: tanvir.id,
      approvedBy: tanvir.id,
    },
  });

  const sTransport = await prisma.lineItem.create({
    data: {
      tripId: srimangalTrip.id,
      title: "Reserved CNG & Local Jeep",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 3001,
      status: "locked",
      createdBy: tanvir.id,
      approvedBy: tanvir.id,
    },
  });

  const sFood = await prisma.lineItem.create({
    data: {
      tripId: srimangalTrip.id,
      title: "Group Meals & Seven-Layer Tea",
      category: "food",
      dayNumber: 2,
      estimatedTotal: 3500,
      status: "locked",
      createdBy: nusrat.id,
      approvedBy: tanvir.id,
    },
  });

  await prisma.lineItemParticipation.createMany({
    data: [
      { lineItemId: sResort.id, userId: tanvir.id, mode: "share" },
      { lineItemId: sResort.id, userId: nusrat.id, mode: "share" },
      { lineItemId: sResort.id, userId: farhana.id, mode: "share" },
      { lineItemId: sTransport.id, userId: tanvir.id, mode: "share" },
      { lineItemId: sTransport.id, userId: nusrat.id, mode: "share" },
      { lineItemId: sTransport.id, userId: farhana.id, mode: "share" },
      { lineItemId: sFood.id, userId: tanvir.id, mode: "share" },
      { lineItemId: sFood.id, userId: nusrat.id, mode: "share" },
      {
        lineItemId: sFood.id,
        userId: farhana.id,
        mode: "individual",
        individualBudget: 700,
      },
    ],
  });

  // Notice 1: Acknowledged expense (Nusrat paid ৳9,000 for Resort)
  const ackNotice = await prisma.paymentNotice.create({
    data: {
      tripId: srimangalTrip.id,
      noticeType: "expense",
      payerId: nusrat.id,
      amount: 9000,
      paidAt: new Date("2026-12-12T12:00:00Z"),
      evidenceType: "transaction_id",
      transactionId: "BKA8821931",
      note: "Paid full cottage advance via bKash Merchant.",
      status: "acknowledged",
      deadlineAt: twoDaysLater,
    },
  });
  await prisma.lineItemPayment.create({
    data: { lineItemId: sResort.id, noticeId: ackNotice.id, allocatedAmount: 9000 },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: ackNotice.id, actorId: nusrat.id, eventType: "created", note: "Uploaded bKash TrxID BKA8821931" },
      { noticeId: ackNotice.id, actorId: tanvir.id, eventType: "acknowledged" },
      { noticeId: ackNotice.id, actorId: farhana.id, eventType: "acknowledged" },
    ],
  });

  // Notice 2: Pending expense (Farhana paid ৳3,001 for CNG/Jeep)
  const pendingNotice = await prisma.paymentNotice.create({
    data: {
      tripId: srimangalTrip.id,
      noticeType: "expense",
      payerId: farhana.id,
      amount: 3001,
      paidAt: now,
      evidenceType: "transaction_id",
      transactionId: "NGD4410287",
      note: "Paid driver booking deposit via Nagad.",
      status: "pending",
      deadlineAt: twoDaysLater,
    },
  });
  await prisma.lineItemPayment.create({
    data: { lineItemId: sTransport.id, noticeId: pendingNotice.id, allocatedAmount: 3001 },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: pendingNotice.id, actorId: farhana.id, eventType: "created", note: "Nagad TrxID NGD4410287" },
      { noticeId: pendingNotice.id, actorId: nusrat.id, eventType: "acknowledged" },
    ],
  });

  // Notice 3: Host-involved disputed notice (auto-escalated to /admin/disputes)
  const escalatedNotice = await prisma.paymentNotice.create({
    data: {
      tripId: srimangalTrip.id,
      noticeType: "expense",
      payerId: tanvir.id,
      amount: 3500,
      paidAt: now,
      evidenceType: "none",
      note: "Claimed cash payment for group dinner & snacks.",
      status: "disputed",
      deadlineAt: twoDaysLater,
    },
  });
  await prisma.lineItemPayment.create({
    data: { lineItemId: sFood.id, noticeId: escalatedNotice.id, allocatedAmount: 3500 },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: escalatedNotice.id, actorId: tanvir.id, eventType: "created", note: "Cash paid to restaurant" },
      {
        noticeId: escalatedNotice.id,
        actorId: nusrat.id,
        eventType: "disputed",
        note: "Receipt total looked closer to ৳2,800 — please share the paper bill.",
      },
      {
        noticeId: escalatedNotice.id,
        actorId: null,
        eventType: "dispute_escalated",
        note: "Escalated to admin review (host involved in dispute)",
      },
    ],
  });

  // ─── Trip 4: Bandarban (Completed + Revealed Ratings + Audit View) ─
  const bandarbanTrip = await prisma.trip.create({
    data: {
      hostId: tanvir.id,
      title: "Bandarban Nilgiri & Boga Lake",
      destination: ["Bandarban", "Ruma", "Boga Lake"],
      startDate: new Date("2026-11-28"),
      endDate: new Date("2026-12-01"),
      maxMembers: 6,
      budgetMin: 6000,
      budgetMax: 8000,
      genderPreference: "mixed",
      status: "completed",
      joinDeadline: new Date("2026-11-24T18:00:00Z"),
      publishedAt: new Date("2026-11-15T10:00:00Z"),
      lockedAt: new Date("2026-11-25T10:00:00Z"),
      completedAt: tenDaysAgo,
    },
  });

  await prisma.tripMember.createMany({
    data: [
      { tripId: bandarbanTrip.id, userId: tanvir.id, role: "host" },
      { tripId: bandarbanTrip.id, userId: nusrat.id, role: "member" },
      { tripId: bandarbanTrip.id, userId: farhana.id, role: "member" },
    ],
  });

  await prisma.tripMember.create({
    data: { tripId: bandarbanTrip.id, userId: sadia.id, role: "member" },
  });

  await prisma.tripRating.createMany({
    data: [
      { tripId: bandarbanTrip.id, raterId: tanvir.id, rateeId: nusrat.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Always on time and super organized with receipts!" },
      { tripId: bandarbanTrip.id, raterId: tanvir.id, rateeId: farhana.id, reliability: 5, communication: 4, punctuality: 5, overall: 5, note: "Great energy throughout the trek." },
      { tripId: bandarbanTrip.id, raterId: nusrat.id, rateeId: tanvir.id, reliability: 5, communication: 5, punctuality: 4, overall: 5, note: "Handled guides and logistics calmly." },
      { tripId: bandarbanTrip.id, raterId: nusrat.id, rateeId: farhana.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Would happily travel again!" },
      { tripId: bandarbanTrip.id, raterId: farhana.id, rateeId: tanvir.id, reliability: 4, communication: 5, punctuality: 5, overall: 5, note: "Clear itinerary and transparent budgeting." },
      { tripId: bandarbanTrip.id, raterId: farhana.id, rateeId: nusrat.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Best co-traveler for keeping expenses logged." },
    ],
  });

  await prisma.tripRating.createMany({
    data: [
      { tripId: bandarbanTrip.id, raterId: tanvir.id, rateeId: sadia.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Sadia kept the group moving and the receipts in order." },
      { tripId: bandarbanTrip.id, raterId: nusrat.id, rateeId: sadia.id, reliability: 5, communication: 4, punctuality: 5, overall: 5, note: "Great at spotting the best local food." },
      { tripId: bandarbanTrip.id, raterId: sadia.id, rateeId: tanvir.id, reliability: 5, communication: 5, punctuality: 4, overall: 5, note: "Clear planning and calm logistics." },
      { tripId: bandarbanTrip.id, raterId: sadia.id, rateeId: nusrat.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Wonderful co-traveler; would join again." },
    ],
  });

  // One unresolved_recorded notice on Tanvir for the Audit View demo
  const unresolvedNotice = await prisma.paymentNotice.create({
    data: {
      tripId: bandarbanTrip.id,
      noticeType: "expense",
      payerId: tanvir.id,
      amount: 1200,
      paidAt: tenDaysAgo,
      evidenceType: "none",
      note: "Local guide tip (no receipt attached).",
      status: "unresolved_recorded",
      deadlineAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: unresolvedNotice.id, actorId: tanvir.id, eventType: "created", note: "Cash paid to trail guide" },
      {
        noticeId: unresolvedNotice.id,
        actorId: null,
        eventType: "auto_expired",
        note: "Deadline passed with 0/2 acknowledgments (below 2/3 quorum).",
      },
    ],
  });

  // ─── Trip 5: Kuakata (Completed + Fully Settled, Zero-Sum Demo) ─
  const kuakataTrip = await prisma.trip.create({
    data: {
      hostId: nusrat.id,
      title: "Kuakata Sunrise & Southern Beach",
      destination: ["Kuakata", "Korushola"],
      startDate: new Date("2026-12-05"),
      endDate: new Date("2026-12-07"),
      maxMembers: 4,
      budgetMin: 4000,
      budgetMax: 6000,
      genderPreference: "mixed",
      status: "completed",
      joinDeadline: new Date("2026-12-01T18:00:00Z"),
      publishedAt: new Date("2026-11-20T10:00:00Z"),
      lockedAt: new Date("2026-12-01T19:00:00Z"),
      completedAt: new Date("2026-12-10T12:00:00Z"),
    },
  });

  await prisma.tripMember.createMany({
    data: [
      { tripId: kuakataTrip.id, userId: nusrat.id, role: "host", joinedAt: new Date("2026-11-21T10:00:00Z") },
      { tripId: kuakataTrip.id, userId: farhana.id, role: "member", joinedAt: new Date("2026-11-22T10:00:00Z") },
      { tripId: kuakataTrip.id, userId: tanvir.id, role: "member", joinedAt: new Date("2026-11-23T10:00:00Z") },
    ],
  });

  const kBus = await prisma.lineItem.create({
    data: {
      tripId: kuakataTrip.id,
      title: "AC Bus (Dhaka ↔ Kuakata)",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 6000,
      actualTotal: 6000,
      status: "locked",
      createdBy: nusrat.id,
      approvedBy: nusrat.id,
    },
  });

  const kLunch = await prisma.lineItem.create({
    data: {
      tripId: kuakataTrip.id,
      title: "Beach Lunch & Snacks",
      category: "food",
      dayNumber: 2,
      estimatedTotal: 2100,
      actualTotal: 2100,
      status: "locked",
      createdBy: farhana.id,
      approvedBy: nusrat.id,
    },
  });

  await prisma.lineItemParticipation.createMany({
    data: [
      { lineItemId: kBus.id, userId: nusrat.id, mode: "share" },
      { lineItemId: kBus.id, userId: farhana.id, mode: "share" },
      { lineItemId: kBus.id, userId: tanvir.id, mode: "share" },
      { lineItemId: kLunch.id, userId: nusrat.id, mode: "share" },
      { lineItemId: kLunch.id, userId: farhana.id, mode: "share" },
      { lineItemId: kLunch.id, userId: tanvir.id, mode: "share" },
    ],
  });

  const kBusNotice = await prisma.paymentNotice.create({
    data: {
      tripId: kuakataTrip.id,
      noticeType: "expense",
      payerId: nusrat.id,
      amount: 6000,
      paidAt: new Date("2026-12-02T10:00:00Z"),
      evidenceType: "transaction_id",
      transactionId: "BKA7712096",
      note: "Booked and paid the AC bus round trip.",
      status: "acknowledged",
      deadlineAt: new Date("2026-12-04T18:00:00Z"),
    },
  });
  await prisma.lineItemPayment.create({
    data: { lineItemId: kBus.id, noticeId: kBusNotice.id, allocatedAmount: 6000 },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: kBusNotice.id, actorId: nusrat.id, eventType: "created", note: "bKash TrxID BKA7712096" },
      { noticeId: kBusNotice.id, actorId: farhana.id, eventType: "acknowledged" },
      { noticeId: kBusNotice.id, actorId: tanvir.id, eventType: "acknowledged" },
    ],
  });

  const kLunchNotice = await prisma.paymentNotice.create({
    data: {
      tripId: kuakataTrip.id,
      noticeType: "expense",
      payerId: farhana.id,
      amount: 2100,
      paidAt: new Date("2026-12-06T13:00:00Z"),
      evidenceType: "transaction_id",
      transactionId: "NGD7712204",
      note: "Paid beach lunch and snacks for the group.",
      status: "acknowledged",
      deadlineAt: new Date("2026-12-08T18:00:00Z"),
    },
  });
  await prisma.lineItemPayment.create({
    data: { lineItemId: kLunch.id, noticeId: kLunchNotice.id, allocatedAmount: 2100 },
  });
  await prisma.noticeEvent.createMany({
    data: [
      { noticeId: kLunchNotice.id, actorId: farhana.id, eventType: "created", note: "Nagad TrxID NGD7712204" },
      { noticeId: kLunchNotice.id, actorId: nusrat.id, eventType: "acknowledged" },
      { noticeId: kLunchNotice.id, actorId: tanvir.id, eventType: "acknowledged" },
    ],
  });

  await prisma.tripRating.createMany({
    data: [
      { tripId: kuakataTrip.id, raterId: nusrat.id, rateeId: farhana.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Great company and a perfectly organized beach day." },
      { tripId: kuakataTrip.id, raterId: nusrat.id, rateeId: tanvir.id, reliability: 5, communication: 4, punctuality: 5, overall: 5, note: "Reliable and easy to plan around." },
      { tripId: kuakataTrip.id, raterId: farhana.id, rateeId: nusrat.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Sunrise trip was flawlessly hosted." },
      { tripId: kuakataTrip.id, raterId: farhana.id, rateeId: tanvir.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Good humor throughout the drive." },
      { tripId: kuakataTrip.id, raterId: tanvir.id, rateeId: nusrat.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Smooth logistics and clear communication." },
      { tripId: kuakataTrip.id, raterId: tanvir.id, rateeId: farhana.id, reliability: 5, communication: 5, punctuality: 5, overall: 5, note: "Lunch and company made the trip." },
    ],
  });

  // ─── Reputation Records ────────────────────────────────────────────
  await prisma.userReputation.createMany({
    data: [
      { userId: tanvir.id, tripsCompleted: 5, tripsHosted: 4, avgRating: 4.9, disputesLostAsPayer: 0, disputesLostAsDisputer: 0 },
      { userId: nusrat.id, tripsCompleted: 3, tripsHosted: 1, avgRating: 5.0, disputesLostAsPayer: 0, disputesLostAsDisputer: 0 },
      { userId: farhana.id, tripsCompleted: 2, tripsHosted: 0, avgRating: 5.0, disputesLostAsPayer: 0, disputesLostAsDisputer: 0 },
      { userId: sadia.id, tripsCompleted: 1, tripsHosted: 0, avgRating: 5.0, disputesLostAsPayer: 0, disputesLostAsDisputer: 0 },
      { userId: ayesha.id, tripsCompleted: 0, tripsHosted: 0, avgRating: 0 },
      { userId: rakib.id, tripsCompleted: 0, tripsHosted: 0, avgRating: 0 },
      { userId: karim.id, tripsCompleted: 0, tripsHosted: 0, avgRating: 0 },
      { userId: admin.id, tripsCompleted: 0, tripsHosted: 0, avgRating: 0 },
    ],
  });

  // ─── Safety Reports (for /admin/reports) ───────────────────────────
  await prisma.report.createMany({
    data: [
      {
        reporterId: nusrat.id,
        targetType: "payment_notice",
        targetId: escalatedNotice.id,
        reason: "Dinner bill amount looks higher than the quoted group menu price; needs receipt verification.",
        status: "pending",
      },
      {
        reporterId: farhana.id,
        targetType: "trip",
        targetId: sajekTrip.id,
        reason: "Sample closed report: double-checking jeep capacity limit before departure.",
        status: "reviewed",
        reviewedBy: admin.id,
        reviewedAt: now,
      },
    ],
  });

  console.log("Demo seed completed! Accounts:");
  console.log("  Verified Host:     tanvir@sathi.travel  / sathi123  (free tier)");
  console.log("  Verified Traveler: nusrat@sathi.travel  / sathi123  (plus tier)");
  console.log("  Verified Traveler: farhana@sathi.travel / sathi123  (free tier)");
  console.log("  Verified Traveler: sadia@sathi.travel   / sathi123  (plus tier, pending request)");
  console.log("  Verified Host:     ayesha@sathi.travel  / sathi123  (women-only host)");
  console.log("  Unverified User:   rakib@sathi.travel   / sathi123  (browse-only demo)");
  console.log("  Pending KYC User:  karim@sathi.travel   / sathi123  (in /admin/kyc)");
  console.log("  Admin Reviewer:    admin@sathi.travel   / admin123  (KYC, Disputes & Reports)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
