"use client";

import * as React from "react";
import { useFormState, useFormStatus } from "react-dom";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createSpaceAction, type SpaceActionResult } from "@/lib/inventory/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Field, Input, NativeSelect } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { SPACE_LIFECYCLE, titleCase } from "@/lib/enums";

type Option = { id: string; name: string };

function Submit() {
  const { pending } = useFormStatus();
  return <Button type="submit" loading={pending}>Create space</Button>;
}

export function AddSpaceDialog({
  floorId,
  floorName,
  spaceTypes,
  parents,
}: {
  floorId: string;
  floorName: string;
  spaceTypes: Option[];
  parents: Option[];
}) {
  const action = createSpaceAction.bind(null, floorId);
  const [state, formAction] = useFormState<SpaceActionResult, FormData>(action, {});
  const [open, setOpen] = React.useState(false);
  const { toast } = useToast();
  const router = useRouter();

  React.useEffect(() => {
    if (state.ok) {
      setOpen(false);
      toast({ title: "Space created", tone: "success" });
      router.refresh();
    }
  }, [state.ok, toast, router]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" disabled={!floorId}>
          <Plus className="h-4 w-4" /> Add space
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add space</DialogTitle>
          <DialogDescription>On {floorName || "the selected floor"}. Custom areas can be carved from a parent space (subdivision).</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name" htmlFor="s-name" required>
              <Input id="s-name" name="name" required placeholder="Suite 4A" />
            </Field>
            <Field label="Code" htmlFor="s-code" required>
              <Input id="s-code" name="code" required placeholder="B1-F4-A" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Space type" htmlFor="s-type" required>
              <NativeSelect id="s-type" name="spaceTypeId" required defaultValue="">
                <option value="" disabled>
                  Select…
                </option>
                {spaceTypes.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Chargeable area (sq ft)" htmlFor="s-area" required>
              <Input id="s-area" name="chargeableArea" type="number" min={1} required placeholder="12000" />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Capacity" htmlFor="s-cap">
              <Input id="s-cap" name="capacity" type="number" min={0} />
            </Field>
            <Field label="Seats" htmlFor="s-seats">
              <Input id="s-seats" name="seats" type="number" min={0} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Lifecycle" htmlFor="s-status">
              <NativeSelect id="s-status" name="status" defaultValue="available">
                {SPACE_LIFECYCLE.map((s) => (
                  <option key={s} value={s}>
                    {titleCase(s)}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Visibility" htmlFor="s-vis">
              <NativeSelect id="s-vis" name="visibility" defaultValue="internal">
                <option value="internal">Internal</option>
                <option value="published">Published</option>
              </NativeSelect>
            </Field>
          </div>
          {parents.length ? (
            <Field label="Carve from parent (optional)" htmlFor="s-parent" hint="Creates a child space; area is checked against the parent's free area.">
              <NativeSelect id="s-parent" name="parentSpaceId" defaultValue="">
                <option value="">— None (standalone) —</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          ) : null}
          {state.error ? <p className="text-sm text-status-blocked">{state.error}</p> : null}
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </DialogClose>
            <Submit />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
