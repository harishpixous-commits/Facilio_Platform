"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { setRateCardActiveAction } from "@/lib/pricing/actions";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function PublishToggle({ cardId, active }: { cardId: string; active: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [pending, start] = React.useTransition();
  return (
    <Button
      variant={active ? "secondary" : "primary"}
      size="sm"
      loading={pending}
      onClick={() =>
        start(async () => {
          const res = await setRateCardActiveAction(cardId, !active);
          if (res.error) toast({ title: "Failed", description: res.error, tone: "error" });
          else {
            toast({ title: active ? "Archived" : "Published & active", tone: "success" });
            router.refresh();
          }
        })
      }
    >
      {active ? "Archive" : "Publish & activate"}
    </Button>
  );
}
