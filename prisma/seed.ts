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
  console.log("Seeding TripTrust (Sathi) Phase 1 data...");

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

  const tanvir = await prisma.user.create({
    data: {
      fullName: "Tanvir Ahmed",
      email: "tanvir@sathi.travel",
      phone: "+8801711000001",
      phoneVerifiedAt: new Date(),
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "verified",
      kycVerifiedAt: new Date(),
    },
  });

  const nusrat = await prisma.user.create({
    data: {
      fullName: "Nusrat Jahan",
      email: "nusrat@sathi.travel",
      phone: "+8801711000002",
      phoneVerifiedAt: new Date(),
      passwordHash: userPassword,
      role: "user",
      gender: "female",
      kycStatus: "verified",
      kycVerifiedAt: new Date(),
    },
  });

  const rakib = await prisma.user.create({
    data: {
      fullName: "Rakib Hasan",
      email: "rakib@sathi.travel",
      phone: "+8801711000003",
      phoneVerifiedAt: new Date(),
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "unverified",
    },
  });

  const karim = await prisma.user.create({
    data: {
      fullName: "Karim Uddin",
      email: "karim@sathi.travel",
      phone: "+8801711000004",
      phoneVerifiedAt: new Date(),
      passwordHash: userPassword,
      role: "user",
      gender: "male",
      kycStatus: "pending",
    },
  });

  const admin = await prisma.user.create({
    data: {
      fullName: "Sathi Admin",
      email: "admin@sathi.travel",
      phone: "+8801711000099",
      phoneVerifiedAt: new Date(),
      passwordHash: adminPassword,
      role: "admin",
      gender: "prefer_not_to_say",
      kycStatus: "verified",
      kycVerifiedAt: new Date(),
    },
  });

  // Reputation records
  for (const u of [tanvir, nusrat, rakib, karim, admin]) {
    await prisma.userReputation.create({
      data: {
        userId: u.id,
        tripsCompleted: u.id === tanvir.id ? 4 : u.id === nusrat.id ? 2 : 0,
        tripsHosted: u.id === tanvir.id ? 3 : u.id === nusrat.id ? 1 : 0,
        avgRating: u.id === tanvir.id ? 4.85 : u.id === nusrat.id ? 4.9 : 0,
      },
    });
  }

  // Pending KYC submission for Karim so /admin/kyc has an item ready to review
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

  // Sample Trip 1: Sajek Valley (Published)
  const sajekTrip = await prisma.trip.create({
    data: {
      hostId: tanvir.id,
      title: "Sajek Valley & Konglak Hill Weekend",
      destination: ["Khagrachari", "Sajek Valley"],
      startDate: new Date("2026-12-18"),
      endDate: new Date("2026-12-20"),
      maxMembers: 8,
      budgetMin: 5500,
      budgetMax: 7000,
      genderPreference: "mixed",
      status: "published",
      joinDeadline: new Date("2026-12-15T18:00:00Z"),
      publishedAt: new Date(),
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

  // Sample Trip 2: Cox's Bazar Women-Only (Forming)
  const coxsTrip = await prisma.trip.create({
    data: {
      hostId: nusrat.id,
      title: "Cox's Bazar & Marine Drive Escape",
      destination: ["Cox's Bazar", "Inani Beach"],
      startDate: new Date("2026-12-25"),
      endDate: new Date("2026-12-28"),
      maxMembers: 6,
      budgetMin: 7000,
      budgetMax: 9000,
      genderPreference: "women_only",
      status: "forming",
      joinDeadline: new Date("2026-12-22T18:00:00Z"),
      publishedAt: new Date(),
    },
  });

  await prisma.tripMember.create({
    data: { tripId: coxsTrip.id, userId: nusrat.id, role: "host" },
  });

  await prisma.lineItem.create({
    data: {
      tripId: coxsTrip.id,
      title: "AC Bus Tickets (Dhaka ↔ Cox's Bazar)",
      category: "transport",
      dayNumber: 1,
      estimatedTotal: 14400,
      status: "approved",
      createdBy: nusrat.id,
      approvedBy: nusrat.id,
    },
  });

  console.log("Seed completed:");
  console.log("  Verified Host:     tanvir@sathi.travel / sathi123");
  console.log("  Verified Traveler: nusrat@sathi.travel / sathi123");
  console.log("  Unverified User:   rakib@sathi.travel  / sathi123");
  console.log("  Pending KYC User:  karim@sathi.travel  / sathi123");
  console.log("  Admin Reviewer:    admin@sathi.travel  / admin123");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
