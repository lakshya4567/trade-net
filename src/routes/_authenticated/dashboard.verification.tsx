import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Field, Pill } from "@/components/site/bits";
import { dateTime, errorMessage } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/dashboard/verification")({ component: Verification });

const KIND_LABEL: Record<string, string> = { identity: "Identity", business: "Business", phone: "Phone" };

function Verification() {
  const { userId, email } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState("identity");
  const [note, setNote] = useState("");
  const { data } = useQuery({
    queryKey: ["verification", userId],
    queryFn: async () => {
      const [profile, records] = await Promise.all([
        supabase.from("profiles").select("is_verified").eq("id", userId).maybeSingle(),
        supabase.from("verification_records").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
      ]);
      if (records.error) throw new Error(records.error.message);
      return { verified: profile.data?.is_verified ?? false, records: records.data };
    },
  });
  const request = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("verification_records").insert({ user_id: userId, kind, note: note.trim() || null });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setNote("");
      toast.success("Request sent. TradeNet staff will review it.");
      await queryClient.invalidateQueries({ queryKey: ["verification"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const submit = (event: FormEvent) => { event.preventDefault(); request.mutate(); };
  const hasPending = (data?.records ?? []).some((record) => record.status === "pending" && record.kind === kind);

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Verification</h1>
      <section className="glass rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Your status</h2>
        <ul className="mt-4 space-y-3">
          <li className="flex flex-wrap items-center gap-3"><Pill tone="good">Confirmed</Pill> Email — {email}</li>
          <li className="flex flex-wrap items-center gap-3"><Pill>Not available yet</Pill> Phone verification by text message</li>
          <li className="flex flex-wrap items-center gap-3">
            {data?.verified ? <Pill tone="gold"><BadgeCheck className="size-3.5" aria-hidden="true" />Verified by TradeNet</Pill> : <Pill>Not verified</Pill>}
            Account review
          </li>
        </ul>
        <p className="mt-4 text-muted-foreground">
          The Verified mark is given only after TradeNet staff review a request. Higher-value activity may need additional checks in future.
        </p>
      </section>

      <form onSubmit={submit} className="glass space-y-4 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Request a review</h2>
        <Field label="What should be verified?">
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger aria-label="Verification type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="identity">My identity</SelectItem>
              <SelectItem value="business">My business or organisation</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Notes for the reviewer (optional)" hint="Do not paste ID numbers here. Staff will contact you about any documents they need.">
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} />
        </Field>
        <Button type="submit" disabled={request.isPending || hasPending}>{hasPending ? "Request already pending" : "Send request"}</Button>
      </form>

      {data && data.records.length > 0 ? (
        <section>
          <h2 className="text-2xl font-semibold">Your requests</h2>
          <ul className="mt-4 space-y-2">
            {data.records.map((record) => (
              <li key={record.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border px-5 py-4">
                <div className="min-w-0">
                  <p className="font-semibold">{KIND_LABEL[record.kind] ?? record.kind}</p>
                  <p className="text-sm text-muted-foreground">Requested {dateTime(record.created_at)}{record.admin_note ? ` · ${record.admin_note}` : ""}</p>
                </div>
                <Pill tone={record.status === "approved" ? "good" : record.status === "rejected" ? "bad" : "gold"} className="capitalize">{record.status}</Pill>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
