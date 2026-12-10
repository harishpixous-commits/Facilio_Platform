"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { Plus } from "lucide-react";
import { createBuildingAction, type FormResult } from "@/lib/properties/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";

function Submit() {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending}>Add building</Button>;
}

export function AddBuildingDialog({ propertyId }: { propertyId: string }) {
  const action = createBuildingAction.bind(null, propertyId);
  const [state, formAction] = useFormState<FormResult, FormData>(action, {});
  const [open, setOpen] = React.useState(false);
  const { toast } = useToast();

  React.useEffect(() => {
    if (state.ok) {
      setOpen(false);
      toast({ title: "Building added", description: "Floors were created automatically.", tone: "success" });
    }
  }, [state.ok, toast]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Plus className="h-4 w-4" /> Add building
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add building</DialogTitle>
          <DialogDescription>Floors (Ground upward) are created automatically for the number of levels.</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-4">
          <Field label="Building name" htmlFor="b-name" required>
            <Input id="b-name" name="name" placeholder="IT Office Block 3" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Code" htmlFor="b-code" required>
              <Input id="b-code" name="code" placeholder="B3" required />
            </Field>
            <Field label="Levels (incl. ground)" htmlFor="b-levels" required>
              <Input id="b-levels" name="levels" type="number" min={1} max={60} defaultValue={5} required />
            </Field>
          </div>
          {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">Cancel</Button>
            </DialogClose>
            <Submit />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
