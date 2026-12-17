import { useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/site/bits";
import { errorMessage } from "@/lib/format";

const REASONS = ["Misleading or inaccurate", "Prohibited item", "Suspected fraud", "Abusive behaviour", "Something else"];

export function ReportDialog({ targetType, targetId, reporterId }: { targetType: "listing" | "user"; targetId: string; reporterId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0] ?? "Something else");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase
      .from("reports")
      .insert({ reporter_id: reporterId, target_type: targetType, target_id: targetId, reason, details: details.trim() || null });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success("Report sent. TradeNet staff will review it.");
    setOpen(false);
    setDetails("");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Flag />
          Report {targetType === "listing" ? "listing" : "member"}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report this {targetType === "listing" ? "listing" : "member"}</DialogTitle>
          <DialogDescription>Reports go to TradeNet staff and are not shown to the other person.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Reason">
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger aria-label="Reason"><SelectValue /></SelectTrigger>
              <SelectContent>
                {REASONS.map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Details (optional)">
            <Textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={2000} rows={4} />
          </Field>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Sending…" : "Send report"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
