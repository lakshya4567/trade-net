import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/site/bits";
import { errorMessage, initials } from "@/lib/format";
import { avatarUrl } from "@/lib/listing-data";
import type { Enums } from "@/integrations/supabase/types";
import { useTradeNetTheme } from "@/components/site/theme-provider";

export const Route = createFileRoute("/_authenticated/dashboard/settings")({ component: Settings });

const ACCOUNT_TYPES: Enums<"account_type">[] = ["individual", "business", "organisation"];
const NOTIFY = [
  { key: "offers", label: "Offers and counteroffers" },
  { key: "auctions", label: "Auction activity" },
  { key: "messages", label: "Messages" },
  { key: "listings", label: "Listing expiry and moderation" },
  { key: "transactions", label: "Trade and dispute updates" },
];

function prefs(value: unknown): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  if (typeof value === "object" && value !== null) {
    for (const [key, flag] of Object.entries(value)) out[key] = flag !== false;
  }
  return out;
}

function Settings() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["settings-page", userId],
    queryFn: async () => {
      const [profile, priv, business, registration] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
        supabase.from("profile_private").select("*").eq("user_id", userId).maybeSingle(),
        supabase.from("businesses").select("id, name, business_type, website, description, is_verified").eq("owner_id", userId).maybeSingle(),
        supabase.rpc("my_business_registration_number"),
      ]);
      return {
        profile: profile.data,
        priv: priv.data,
        business: business.data,
        registration: registration.data ?? "",
        avatar: await avatarUrl(supabase, profile.data?.avatar_path ?? null),
      };
    },
  });

  const [name, setName] = useState("");
  const [accountType, setAccountType] = useState<Enums<"account_type">>("individual");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [bio, setBio] = useState("");
  const [phone, setPhone] = useState("");
  const [allowMessages, setAllowMessages] = useState(true);
  const [notify, setNotify] = useState<Record<string, boolean>>({});
  const [bizName, setBizName] = useState("");
  const [bizType, setBizType] = useState("");
  const [bizReg, setBizReg] = useState("");
  const [bizSite, setBizSite] = useState("");
  const [bizAbout, setBizAbout] = useState("");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data) return;
    setName(data.profile?.display_name ?? "");
    setAccountType(data.profile?.account_type ?? "individual");
    setCity(data.profile?.city ?? "");
    setState(data.profile?.state ?? "");
    setBio(data.profile?.bio ?? "");
    setPhone(data.priv?.phone ?? "");
    setAllowMessages(data.priv?.allow_messages ?? true);
    setNotify(prefs(data.priv?.notify_prefs));
    setBizName(data.business?.name ?? "");
    setBizType(data.business?.business_type ?? "");
    setBizReg(data.registration);
    setBizSite(data.business?.website ?? "");
    setBizAbout(data.business?.description ?? "");
  }, [data]);

  const run = async (work: () => Promise<{ error: { message: string } | null }>, done: string) => {
    setBusy(true);
    const { error } = await work();
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(done);
    await queryClient.invalidateQueries({ queryKey: ["settings-page"] });
    await queryClient.invalidateQueries({ queryKey: ["my-name"] });
  };

  const saveProfile = (event: FormEvent) => {
    event.preventDefault();
    void run(
      async () => supabase.from("profiles").update({ display_name: name.trim(), account_type: accountType, city: city.trim() || null, state: state.trim() || null, bio: bio.trim() || null }).eq("id", userId),
      "Profile saved.",
    );
  };
  const savePrivate = (event: FormEvent) => {
    event.preventDefault();
    void run(
      async () => supabase.from("profile_private").update({ phone: phone.trim() || null, allow_messages: allowMessages, notify_prefs: notify }).eq("user_id", userId),
      "Contact and privacy settings saved.",
    );
  };
  const saveBusiness = (event: FormEvent) => {
    event.preventDefault();
    const fields = { name: bizName.trim(), business_type: bizType.trim() || null, registration_number: bizReg.trim() || null, website: bizSite.trim() || null, description: bizAbout.trim() || null };
    void run(
      async () => (data?.business ? supabase.from("businesses").update(fields).eq("owner_id", userId) : supabase.from("businesses").insert({ ...fields, owner_id: userId })),
      "Business details saved.",
    );
  };
  const changePassword = (event: FormEvent) => {
    event.preventDefault();
    void run(async () => supabase.auth.updateUser({ password: next, current_password: current }), "Password changed.").then(() => { setCurrent(""); setNext(""); });
  };
  const uploadAvatar = (file: File | undefined) => {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024) {
      toast.error("Choose a JPEG, PNG or WebP image under 2 MB.");
      return;
    }
    const path = `${userId}/${crypto.randomUUID()}`;
    void run(async () => {
      const upload = await supabase.storage.from("avatars").upload(path, file, { contentType: file.type });
      if (upload.error) return { error: upload.error };
      return supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
    }, "Profile picture updated.");
  };

  const isBusiness = accountType !== "individual";
  const { theme, setTheme } = useTradeNetTheme();

  return (
    <div className="space-y-8">
      <h1 className="text-4xl font-bold">Settings</h1>

      <section className="glass glass-sheen space-y-5 rounded-3xl p-7">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">TradeNet appearance</p>
          <h2 className="mt-2 text-2xl font-semibold">Choose your theme</h2>
          <p className="mt-2 text-sm text-muted-foreground">Your choice is saved on this device and can be changed any time.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" onClick={() => setTheme("classic")} aria-pressed={theme === "classic"} className={`group rounded-2xl border p-4 text-left transition-all ${theme === "classic" ? "border-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
            <span className="mb-3 flex h-20 overflow-hidden rounded-xl border border-white/10">
              <span className="w-2/3 bg-[#090909]" />
              <span className="flex-1 bg-[#FFD500]" />
            </span>
            <span className="block font-semibold">Classic Yellow</span>
            <span className="mt-1 block text-sm text-muted-foreground">Original TradeNet black and yellow palette</span>
            <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary">{theme === "classic" ? "✓ Currently active" : "Switch to Classic"}</span>
          </button>
          <button type="button" onClick={() => setTheme("obsidian")} aria-pressed={theme === "obsidian"} className={`group rounded-2xl border p-4 text-left transition-all ${theme === "obsidian" ? "border-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
            <span className="mb-3 flex h-20 overflow-hidden rounded-xl border border-white/10">
              <span className="w-2/3 bg-[#090D18]" />
              <span className="flex-1 bg-[#D6B879]" />
            </span>
            <span className="block font-semibold">Midnight Obsidian</span>
            <span className="mt-1 block text-sm text-muted-foreground">Champagne gold, graphite glass and ivory</span>
            <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary">{theme === "obsidian" ? "✓ Currently active" : "Switch to Obsidian"}</span>
          </button>
          <button type="button" onClick={() => setTheme("emerald")} aria-pressed={theme === "emerald"} className={`group rounded-2xl border p-4 text-left transition-all ${theme === "emerald" ? "border-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
            <span className="mb-3 flex h-20 overflow-hidden rounded-xl border border-white/10">
              <span className="w-2/3 bg-[#0B211B]" />
              <span className="flex-1 bg-[#69D6A5]" />
            </span>
            <span className="block font-semibold">Emerald Noir</span>
            <span className="mt-1 block text-sm text-muted-foreground">Deep forest, jade green and soft platinum</span>
            <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary">{theme === "emerald" ? "✓ Currently active" : "Switch to Emerald Noir"}</span>
          <button type="button" onClick={() => setTheme("copper")} aria-pressed={theme === "copper"} className={`group rounded-2xl border p-4 text-left transition-all ${theme === "copper" ? "border-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
            <span className="mb-3 flex h-20 overflow-hidden rounded-xl border border-white/10">
              <span className="w-2/3 bg-[#171412]" />
              <span className="flex-1 bg-[#D58A55]" />
            </span>
            <span className="block font-semibold">Carbon Copper</span>
            <span className="mt-1 block text-sm text-muted-foreground">Warm carbon, brushed copper and ivory</span>
            <span className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary">{theme === "copper" ? "✓ Currently active" : "Switch to Carbon Copper"}</span>
          </button>
          </button>
        </div>
      </section>


      <form onSubmit={saveProfile} className="glass space-y-5 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Public profile</h2>
        <div className="flex items-center gap-5">
          {data?.avatar ? (
            <img src={data.avatar} alt="" className="size-20 rounded-full object-cover" />
          ) : (
            <span className="flex size-20 items-center justify-center rounded-full bg-primary/12 font-display text-2xl font-bold text-primary">{initials(name || "T")}</span>
          )}
          <label className="cursor-pointer rounded-full border border-input px-4 py-2 text-sm font-semibold hover:border-primary hover:text-primary">
            Change picture
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => { uploadAvatar(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name or business name"><Input value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} /></Field>
          <Field label="Account type">
            <Select value={accountType} onValueChange={(value) => setAccountType(ACCOUNT_TYPES.find((type) => type === value) ?? "individual")}>
              <SelectTrigger aria-label="Account type"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ACCOUNT_TYPES.map((type) => <SelectItem key={type} value={type} className="capitalize">{type}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label="City"><Input value={city} onChange={(event) => setCity(event.target.value)} maxLength={80} /></Field>
          <Field label="State"><Input value={state} onChange={(event) => setState(event.target.value)} maxLength={80} /></Field>
        </div>
        <Field label="About"><Textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={1000} rows={3} /></Field>
        <Button type="submit" disabled={busy}>Save profile</Button>
      </form>

      {isBusiness ? (
        <form onSubmit={saveBusiness} className="glass space-y-5 rounded-3xl p-7">
          <h2 className="text-2xl font-semibold">Business details</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Registered name"><Input value={bizName} onChange={(event) => setBizName(event.target.value)} required maxLength={120} /></Field>
            <Field label="Type of business"><Input value={bizType} onChange={(event) => setBizType(event.target.value)} maxLength={80} placeholder="Retailer, manufacturer, NGO…" /></Field>
            <Field label="Registration number" hint="Kept private. Shown only to you and TradeNet staff."><Input value={bizReg} onChange={(event) => setBizReg(event.target.value)} maxLength={60} /></Field>
            <Field label="Website"><Input value={bizSite} onChange={(event) => setBizSite(event.target.value)} maxLength={200} /></Field>
          </div>
          <Field label="Description"><Textarea value={bizAbout} onChange={(event) => setBizAbout(event.target.value)} maxLength={1000} rows={3} /></Field>
          <p className="text-sm text-muted-foreground">Team members with their own permissions are not available yet; a business account has one sign-in for now.</p>
          <Button type="submit" disabled={busy}>Save business details</Button>
        </form>
      ) : null}

      <form onSubmit={savePrivate} className="glass space-y-5 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Contact, privacy and notifications</h2>
        <Field label="Phone number" hint="Private. Never shown on your profile.">
          <Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} maxLength={20} autoComplete="tel" />
        </Field>
        <label className="flex items-center justify-between gap-4">
          <span>Allow other members to start conversations with me</span>
          <Switch checked={allowMessages} onCheckedChange={setAllowMessages} />
        </label>
        <fieldset className="space-y-3">
          <legend className="font-semibold">Notify me about</legend>
          {NOTIFY.map((entry) => (
            <label key={entry.key} className="flex items-center justify-between gap-4">
              <span>{entry.label}</span>
              <Switch checked={notify[entry.key] !== false} onCheckedChange={(checked) => setNotify((value) => ({ ...value, [entry.key]: checked }))} />
            </label>
          ))}
          <p className="text-sm text-muted-foreground">Notifications currently appear inside TradeNet only. Email notifications are not available yet.</p>
        </fieldset>
        <Button type="submit" disabled={busy}>Save settings</Button>
      </form>

      <form onSubmit={changePassword} className="glass space-y-5 rounded-3xl p-7">
        <h2 className="text-2xl font-semibold">Change password</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Current password"><Input type="password" value={current} onChange={(event) => setCurrent(event.target.value)} required autoComplete="current-password" /></Field>
          <Field label="New password"><Input type="password" value={next} onChange={(event) => setNext(event.target.value)} required minLength={8} autoComplete="new-password" /></Field>
        </div>
        <p className="text-sm text-muted-foreground">If you signed up with Google or Lovable, you don't have a password here.</p>
        <Button type="submit" disabled={busy}>Change password</Button>
      </form>
    </div>
  );
}
