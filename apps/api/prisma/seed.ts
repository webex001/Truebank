import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seed } from "../src/seed/seed";

const prisma = new PrismaClient();

seed(prisma)
  .then(({ users }) => console.log(`Seeded demo users: ${users.join(", ")}`))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
