import { useState, type FormEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/site/bits";
import { ListingCard } from "@/components/listing/listing-card";
import { errorMessage, inr } from "@/lib/format";
import { fetchListingsByIds } from "@/lib/my-data";
import { categoriesQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/dashboard/wants")({ component: Wants });

const ANY = "any";

function Wants() {
  const { userId } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const { data: categories = [] } = useQuery(categoriesQuery);
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState(ANY);
  const [maxValue, setMaxValue] = useState("");

  const wants = useQuery({
    queryKey: ["wants", userId],
    queryFn: async () => {
      const { data, error } = await supabase.from("want_list_items").select("*").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
  });
  const matches = useQuery({
    queryKey: ["matches", userId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_matches");
      if (error) throw new Error(error.message);
      return fetchListingsByIds(data.map((row) => row.id));
    },
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["wants"] });
    await queryClient.invalidateQueries({ queryKey: ["matches"] });
  };
  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("want_list_items").insert({
        user_id: userId,
        title: title.trim(),
        category_id: categoryId === ANY ? null : categoryId,
        max_value: maxValue ? Number(maxValue) : null,
      });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => { setTitle(""); setMaxValue(""); setCategoryId(ANY); await refresh(); },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("want_list_items").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
    onError: (error) => toast.error(errorMessage(error)),
  });

  const submit = (event: FormEvent) => { event.preventDefault(); add.mutate(); };
  const categoryName = (id: string | null) => categories.find((category) => category.id === id)?.name;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-4xl font-bold">Want list</h1>
        <p className="mt-2 text-muted-foreground">Say what you are looking for. Listings that fit by name, brand or category show up below. Your want list is private.</p>
      </header>
      <form onSubmit={submit} className="glass grid gap-4 rounded-3xl p-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto] md:items-end">
        <Field label="I'm looking for">
          <Input value={title} onChange={(event) => setTitle(event.target.value)} required minLength={2} maxLength={120} placeholder="Mirrorless camera" />
        </Field>
        <Field label="Category">
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger aria-label="Category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any category</SelectItem>
              {categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.parent_id ? `— ${category.name}` : category.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Up to (₹)">
          <Input inputMode="numeric" value={maxValue} onChange={(event) => setMaxValue(event.target.value.replace(/\D/g, ""))} placeholder="No limit" />
        </Field>
        <Button type="submit" disabled={add.isPending}>Add</Button>
      </form>

      <ul className="space-y-2">
        {(wants.data ?? []).map((want) => (
          <li key={want.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-border px-4 py-3">
            <div className="min-w-0">
              <p className="truncate font-semibold">{want.title}</p>
              <p className="truncate text-sm text-muted-foreground">
                {categoryName(want.category_id) ?? "Any category"}{want.max_value !== null ? ` · up to ${inr(want.max_value)}` : ""}
              </p>
            </div>
            <Button variant="ghost" size="icon" aria-label={`Remove ${want.title}`} onClick={() => remove.mutate(want.id)}><Trash2 /></Button>
          </li>
        ))}
        {wants.data?.length === 0 ? <li className="text-muted-foreground">Your want list is empty.</li> : null}
      </ul>

      <section>
        <h2 className="text-2xl font-semibold">Matching listings</h2>
        {matches.data?.length === 0 ? <p className="mt-3 text-muted-foreground">No live listings match your want list yet.</p> : null}
        <div className="mt-5 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {(matches.data ?? []).map((listing) => <ListingCard key={listing.id} listing={listing} />)}
        </div>
      </section>
    </div>
  );
}
