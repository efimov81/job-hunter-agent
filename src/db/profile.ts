
import { desc } from "drizzle-orm";

import { db } from "./drizzle.js";
import { candidateProfileVersion } from "./schema/schema.js";

async function getLatestProfileVersion() {
  const [profile] = await db
    .select()
    .from(candidateProfileVersion)
    .orderBy(desc(candidateProfileVersion.version))
    .limit(1);

  if (!profile) {
    throw new Error("Candidate profile not found");
  }

  return profile;
}

function ensureProfileObject(
  profile: unknown,
): Record<string, unknown> {
  if (
    typeof profile !== "object" ||
    profile === null ||
    Array.isArray(profile)
  ) {
    throw new Error("Candidate profile must be a JSON object");
  }

  return profile as Record<string, unknown>;
}

export async function getCandidateProfile() {
  const current = await getLatestProfileVersion();
  const profile = ensureProfileObject(current.profile);

  return {
    ...profile,
    version: current.version,
    label: current.label,
    updatedAt: current.createdAt,
  };
}

export async function updateCandidateProfile(
  updates: Record<string, unknown>,
) {
  const created = await db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(candidateProfileVersion)
      .orderBy(desc(candidateProfileVersion.version))
      .limit(1);

    if (!current) {
      throw new Error("Candidate profile not found");
    }

    const currentProfile = ensureProfileObject(current.profile);

    const updatedProfile = {
      ...currentProfile,
      ...updates,
    };

    const profileJson = JSON.parse(
      JSON.stringify(updatedProfile),
    ) as Record<string, unknown>;

    const nextVersion = current.version + 1;

    const [created] = await tx
      .insert(candidateProfileVersion)
      .values({
        version: nextVersion,
        label: `Profile version ${nextVersion}`,
        profile: profileJson,
      })
      .returning();

    if (!created) {
      throw new Error("Failed to create candidate profile version");
    }

    return created;
  });

  const profile = ensureProfileObject(created.profile);

  return {
    ...profile,
    version: created.version,
    label: created.label,
    updatedAt: created.createdAt,
  };
}

export async function getProfileVersions() {
  return db
    .select({
      id: candidateProfileVersion.id,
      version: candidateProfileVersion.version,
      label: candidateProfileVersion.label,
      createdAt: candidateProfileVersion.createdAt,
    })
    .from(candidateProfileVersion)
    .orderBy(desc(candidateProfileVersion.version));
}
