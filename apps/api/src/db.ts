import { PrismaClient } from "@prisma/client";

export const prisma = new PrismaClient();

/** The client type that works both inside and outside `prisma.$transaction`. */
export type Db = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;
