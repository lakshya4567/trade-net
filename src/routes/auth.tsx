import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/site/bits";
import { Logo } from "@/components/site/logo";
import { errorMessage } from "@/lib/format";

const RETURN_KEY = "tradenet:return-to";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => {
    const target = search["redirect"];
    return typeof target === "string" && target.startsWith("/") && !target.startsWith("//") ? { redirect: target } : {};
  },
  head: () => ({
    meta: [
      { title: "Sign in or join — TradeNet" },
      { name: "description", content: "Sign in to TradeNet or create an individual, business or organisation account." },
      { property: "og:title", content: "Sign in or join — TradeNet" },
      { property: "og:description", content: "Create a TradeNet account to list assets, make offers and trade." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";
const ACCOUNT_TYPES = [
  { value: "individual", label: "Individual" },
  { value: "business", label: "Business" },
  { value: "organisation", label: "Organisation" },
];

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

async function social(provider: "google" | "lovable") {
  if (provider === "google") {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin + "/auth" },
    });
    if (error) toast.error(errorMessage(error));
    return;
  }

  const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin + "/auth" });
  if (result.error) toast.error(errorMessage(result.error));
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState("individual");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  useEffect(() => {
    if (search.redirect) window.sessionStorage.setItem(RETURN_KEY, search.redirect);
  }, [search.redirect]);

  useEffect(() => {
    if (!ready || !user) return;
    const stored = window.sessionStorage.getItem(RETURN_KEY);
    window.sessionStorage.removeItem(RETURN_KEY);
    const target = stored && stored.startsWith("/") && !stored.startsWith("//") ? stored : "/dashboard";
    void navigate({ href: target, replace: true });
  }, [ready, user, navigate]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim(), account_type: accountType },
          },
        });
        if (error) throw error;
        if (!data.session) setSent("We sent a confirmation link to your email. Open it to finish creating your account.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        setSent("If an account exists for that email, a password reset link is on its way.");
      }
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };


  const heading = mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-5 py-14">
      <Logo className="self-center" />
      <div className="glass glass-sheen mt-8 rounded-[2rem] p-7 sm:p-9">
        <h1 className="text-3xl font-bold">{heading}</h1>
        <p className="mt-2 text-muted-foreground">
          {mode === "forgot" ? "Enter your email and we'll send you a reset link." : "Your assets. Your value. More possibilities."}
        </p>

        {sent ? (
          <p role="status" className="mt-6 rounded-2xl border border-primary/40 bg-primary/10 p-4 text-primary">{sent}</p>
        ) : null}

        {mode !== "forgot" ? (
          <div className="mt-6 space-y-3">
            <button
              type="button"
              onClick={() => void social("google")}
              className="flex h-11 w-full items-center justify-center gap-[10px] rounded-full border border-[#8E918F] bg-[#131314] px-3 text-sm font-medium text-[#E3E3E3] transition-opacity hover:opacity-90 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
            >
              <GoogleLogo />
              Continue with Google
            </button>
            <Button type="button" variant="outline" className="h-11 w-full" onClick={() => void social("lovable")}>
              <LovableMark className="size-[18px]" />
              Continue with Lovable
            </Button>
            <div className="flex items-center gap-3 pt-2 text-sm text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or use email
              <span className="h-px flex-1 bg-border" />
            </div>
          </div>
        ) : null}

        <form onSubmit={submit} className="mt-5 space-y-4">
          {mode === "signup" ? (
            <>
              <Field label="Name or business name">
                <Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} autoComplete="name" />
              </Field>
              <Field label="Account type">
                <Select value={accountType} onValueChange={setAccountType}>
                  <SelectTrigger aria-label="Account type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACCOUNT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </>
          ) : null}
          <Field label="Email">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
          </Field>
          {mode !== "forgot" ? (
            <Field label="Password" {...(mode === "signup" ? { hint: "At least 8 characters." } : {})}>
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                minLength={mode === "signup" ? 8 : 1}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
            </Field>
          ) : null}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? "Please wait…" : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
          </Button>
        </form>

        <div className="mt-6 space-y-2 text-center text-sm text-muted-foreground">
          {mode === "signin" ? (
            <>
              <p>
                New to TradeNet?{" "}
                <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setMode("signup"); setSent(null); }}>
                  Create an account
                </button>
              </p>
              <p>
                <button type="button" className="hover:text-foreground hover:underline" onClick={() => { setMode("forgot"); setSent(null); }}>
                  Forgot your password?
                </button>
              </p>
            </>
          ) : (
            <p>
              Already have an account?{" "}
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => { setMode("signin"); setSent(null); }}>
                Sign in
              </button>
            </p>
          )}
          <p>
            By continuing you agree to TradeNet's <Link to="/policies" className="text-primary hover:underline">fees and policies</Link>.
          </p>
        </div>
      </div>
    </div>
  );
}
