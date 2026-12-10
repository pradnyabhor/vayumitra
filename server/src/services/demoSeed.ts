import { Container } from "../container.js";
import { hashSha256Token } from "./passwordCrypto.js";

const DEMO_SEED_MEMBERS = [
  {
    id: "m-riya",
    name: "Riya",
    ageGroup: "adult" as const,
    sensitiveFlags: {
      child: false,
      olderAdult: false,
      respiratoryCondition: false,
      pregnancy: false,
    },
    commuteMode: "metro",
    commuteDistanceKm: 12,
  },
  {
    id: "m-aarav",
    name: "Aarav",
    ageGroup: "child" as const,
    sensitiveFlags: {
      child: true,
      olderAdult: false,
      respiratoryCondition: true,
      pregnancy: false,
    },
    commuteMode: "school_bus",
    commuteDistanceKm: 5,
  },
  {
    id: "m-dadaji",
    name: "Dadaji",
    ageGroup: "olderAdult" as const,
    sensitiveFlags: {
      child: false,
      olderAdult: true,
      respiratoryCondition: false,
      pregnancy: false,
    },
    commuteMode: "walk",
    commuteDistanceKm: 2,
  },
];

const DEMO_SEED_ROOMS = [
  {
    id: "r-living",
    name: "Living Room",
    volumeM3: 65,
    hasPurifier: true,
    purifierCadrM3h: 300,
    windowsHabit: "closed" as const,
  },
  {
    id: "r-bedroom",
    name: "Master Bedroom",
    volumeM3: 45,
    hasPurifier: true,
    purifierCadrM3h: 220,
    windowsHabit: "closed" as const,
  },
  {
    id: "r-kids",
    name: "Kids Room",
    volumeM3: 40,
    hasPurifier: false,
    purifierCadrM3h: 0,
    windowsHabit: "closed" as const,
  },
];

const DEMO_SEED_USERS = [
  {
    id: "demo-user-riya",
    email: "riya@vayumitra.local",
    passwordHash: "demo",
    displayName: "Riya",
    token: "demo-token-riya",
  },
  {
    id: "demo-user-dadaji",
    email: "dadaji@vayumitra.local",
    passwordHash: "demo",
    displayName: "Dadaji",
    token: "demo-token-dadaji",
  },
  {
    id: "demo-user-kulkarni",
    email: "kulkarni@vayumitra.local",
    passwordHash: "demo",
    displayName: "Mr. Kulkarni",
    token: "demo-token-kulkarni",
  },
];

function buildSeedHousehold() {
  return {
    id: "demo-household",
    name: "Riya's Household (Delhi-NCR)",
    location: { name: "Delhi-NCR", lat: 28.6139, lng: 77.209 },
    members: DEMO_SEED_MEMBERS,
    rooms: DEMO_SEED_ROOMS,
    cookingFuel: "lpg" as const,
    aiPersonalizationConsent: true,
    shareWithCommunityConsent: true,
    preferredLanguage: "en" as const,
  };
}

async function seedDemoUsersAndSessions(c: Container, expiresAt: Date): Promise<void> {
  for (const u of DEMO_SEED_USERS) {
    await c.householdRepo.createUser({
      id: u.id,
      email: u.email,
      passwordHash: u.passwordHash,
      displayName: u.displayName,
    });
    await c.householdRepo.createSession({
      tokenHash: hashSha256Token(u.token),
      userId: u.id,
      householdId: "demo-household",
      expiresAt,
    });
  }

  await c.householdRepo.createMembership({
    userId: "demo-user-dadaji",
    householdId: "demo-household",
    role: "MEMBER",
    scopes: ["READ"],
    status: "ACTIVE",
  });
  await c.householdRepo.createMembership({
    userId: "demo-user-kulkarni",
    householdId: "demo-household",
    role: "OWNER",
    scopes: ["READ", "CREATE", "UPDATE", "DELETE", "INVITE", "REVOKE", "AUDIT"],
    status: "ACTIVE",
  });
}

/** Seeds synthetic demo household, users, memberships, and sessions into the configured container. */
export async function seedDemoData(c: Container): Promise<void> {
  try {
    const existing = await c.householdRepo.getHousehold("demo-household");
    if (existing) return;

    const now = c.clock.now();
    const expiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    await c.householdRepo.createHousehold(buildSeedHousehold(), "demo-user-riya");
    await seedDemoUsersAndSessions(c, expiresAt);
  } catch (err) {
    console.warn("Demo data seeding notice:", err);
  }
}
