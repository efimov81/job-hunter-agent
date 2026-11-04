
import "dotenv/config";
import { readFile } from "node:fs/promises";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  const profilePath = new URL("./candidate-profile.json", import.meta.url);
  const profileJson = await readFile(profilePath, "utf8");
  const profile = JSON.parse(profileJson) as Prisma.InputJsonValue;

  const result = await prisma.candidateProfileVersion.upsert({
    where: { version: 1 },
    update: {
      profile,
      label: "Initial candidate profile",
    },
    create: {
      version: 1,
      label: "Initial candidate profile",
      profile,
    },
  });

  console.log(`Candidate profile saved: version ${result.version}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
