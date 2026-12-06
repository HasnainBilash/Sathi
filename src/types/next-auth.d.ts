import { DefaultSession, DefaultUser } from "next-auth";
import { DefaultJWT } from "next-auth/jwt";

export type AppUserRole = "user" | "community_moderator" | "admin";
export type AppKycStatus = "unverified" | "pending" | "verified" | "rejected";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      role: AppUserRole;
      kycStatus: AppKycStatus;
    } & DefaultSession["user"];
  }

  interface User extends DefaultUser {
    id: string;
    role: AppUserRole;
    kycStatus: AppKycStatus;
  }
}

declare module "next-auth/jwt" {
  interface JWT extends DefaultJWT {
    id: string;
    role: AppUserRole;
    kycStatus: AppKycStatus;
  }
}
