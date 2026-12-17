import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/site/bits";
import { errorMessage } from "@/lib/format";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — TradeNet" },
      { name: "description", content: "Set a new password for your TradeNet account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a new password — TradeNet" },
      { property: "og:description", content: "Set a new password for your TradeNet account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setRecovery(window.location.hash.includes("type=recovery") || window.location.search.includes("type=recovery"));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error(errorMessage(error));
      return;
    }
    toast.success("Your password has been changed.");
    await navigate({ to: "/dashboard" });
  };

  const canReset = ready && user !== null;

  return (
    <div className="mx-auto w-full max-w-md px-5 py-16">
      <div className="glass rounded-[2rem] p-7 sm:p-9">
        <h1 className="text-3xl font-bold">Choose a new password</h1>
        {!ready ? <p className="mt-4 text-muted-foreground">Checking your reset link…</p> : null}
        {ready && !canReset ? (
          <div className="mt-4 space-y-4">
            <p className="text-muted-foreground">
              {recovery ? "This reset link has expired or was already used." : "Open the reset link from your email to choose a new password."}
            </p>
            <Button asChild><Link to="/auth">Back to sign in</Link></Button>
          </div>
        ) : null}
        {canReset ? (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <Field label="New password" hint="At least 8 characters.">
              <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} autoComplete="new-password" />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Save new password"}
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
