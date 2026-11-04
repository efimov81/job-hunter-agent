import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";

async function getLatestProfileVersion() {
  const profile = await prisma.candidateProfileVersion.findFirst({
    orderBy: {
      version: "desc",
    },
  });

  if (!profile) {
    throw new Error("Candidate profile not found");
  }

  return profile;
}

function ensureProfileObject(
  profile: Prisma.JsonValue,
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
  const created = await prisma.$transaction(async (tx) => {
    const current = await tx.candidateProfileVersion.findFirst({
      orderBy: {
        version: "desc",
      },
    });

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
    ) as Prisma.InputJsonValue;

    const nextVersion = current.version + 1;

    return tx.candidateProfileVersion.create({
      data: {
        version: nextVersion,
        label: `Profile version ${nextVersion}`,
        profile: profileJson,
      },
    });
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
  return prisma.candidateProfileVersion.findMany({
    orderBy: {
      version: "desc",
    },
    select: {
      id: true,
      version: true,
      label: true,
      createdAt: true,
    },
  });
}