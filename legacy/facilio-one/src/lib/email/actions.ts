"use server";

import { revalidatePath } from "next/cache";
import { clearDevMails, isDevMailboxEnabled } from "./dev-store";

export async function clearMailboxAction() {
  if (!isDevMailboxEnabled()) return;
  await clearDevMails();
  revalidatePath("/dev/mailbox");
}
