import { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib';
import { AppLoadingState } from '@/components/shared/app-loading-state';
import { Button } from '@/components/ui/button';
import type { PaginationMeta } from '@/types/api';

const categories = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
type Category = typeof categories[number];
type Ingredient = { name: string; quantity?: number | null; unit?: string | null; group?: string | null; food_group?: string | null };
type Meal = {
   id: number; version: number; name: string; category: Category; description: string | null;
   preparation_steps: string[] | null; instructions: string | null;
   ingredients: Ingredient[] | null; servings: number | null; prep_minutes: number | null;
};

const initial = { name: '', category: 'breakfast' as Category, description: '', steps: '', instructions: '', servings: '', minutes: '', ingredients: [] as Ingredient[] };

export default function FoodMenu() {
   const client = useQueryClient();
   const [page, setPage] = useState(1);
   const [category, setCategory] = useState<Category | ''>('');
   const [search, setSearch] = useState('');
   const [editing, setEditing] = useState<Meal | null | undefined>();
   const [draft, setDraft] = useState(initial);
   const [conflict, setConflict] = useState(false);
   const meals = useQuery({
      queryKey: ['admin-food-menu', page, category, search.trim()],
      queryFn: async ({ signal }) => (await api.get<{ data: Meal[]; meta: PaginationMeta }>('/v1/admin/food-menu/meals', {
         params: { page, per_page: 20, category: category || undefined, search: search.trim() || undefined }, signal,
      })).data,
   });
   const save = useMutation({
      mutationFn: async () => {
         const input = {
            name: draft.name.trim(), category: draft.category, description: draft.description.trim() || null,
            preparation_steps: draft.steps.split('\n').map(step => step.trim()).filter(Boolean),
            instructions: draft.instructions.trim() || null, ingredients: draft.ingredients,
            servings: draft.servings ? Number(draft.servings) : null,
            prep_minutes: draft.minutes ? Number(draft.minutes) : null,
         };
         if (editing) await api.put(`/v1/admin/food-menu/meals/${editing.id}`, { ...input, version: editing.version });
         else await api.post('/v1/admin/food-menu/meals', input);
      },
      onSuccess: async () => {
         setEditing(undefined);
         await client.invalidateQueries({ queryKey: ['admin-food-menu'] });
      },
      onError: (error) => {
         if (isAxiosError(error) && error.response?.status === 409) {
            setConflict(true);
            void meals.refetch();
         }
      },
   });
   function open(meal: Meal | null) {
      save.reset();
      setConflict(false);
      setEditing(meal);
      setDraft(meal ? {
         name: meal.name, category: meal.category, description: meal.description ?? '',
         steps: meal.preparation_steps?.join('\n') ?? '', instructions: meal.instructions ?? '',
         servings: meal.servings?.toString() ?? '', minutes: meal.prep_minutes?.toString() ?? '',
         ingredients: meal.ingredients ?? [],
      } : initial);
   }
   function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!draft.name.trim() || save.isPending || conflict) return;
      save.mutate();
   }
   function changeIngredient(index: number, values: Partial<Ingredient>) {
      setDraft(current => ({ ...current, ingredients: current.ingredients.map((item, i) => index === i ? { ...item, ...values } : item) }));
   }
   const inputClass = 'rounded-lg border border-border bg-background px-3 py-2';
   const message = isAxiosError(save.error) && save.error.response?.data?.message;
   return <main className="admin-page space-y-5">
      <header className="glass-panel flex flex-wrap items-center justify-between gap-3 p-5">
         <h1 className="text-xl font-semibold">Food Menu catalogue</h1>
         <Button onClick={() => open(null)} disabled={save.isPending}>Add meal</Button>
      </header>
      {editing !== undefined && <form onSubmit={submit} className="glass-panel space-y-4 p-5">
         <h2 className="font-semibold">{editing ? 'Edit meal' : 'Add meal'}</h2>
         {save.isError && <p role="alert" className="text-destructive">{conflict
            ? 'This meal changed. Reopen it from the catalogue to review the latest version.' : message || 'Unable to save this meal.'}</p>}
         <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1">Name<input required maxLength={160} className={inputClass} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="grid gap-1">Category<select className={inputClass} value={draft.category} onChange={e => setDraft({ ...draft, category: e.target.value as Category })}>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
            <label className="grid gap-1">Servings<input type="number" min={1} max={1000} className={inputClass} value={draft.servings} onChange={e => setDraft({ ...draft, servings: e.target.value })} /></label>
            <label className="grid gap-1">Prep minutes<input type="number" min={0} max={10000} className={inputClass} value={draft.minutes} onChange={e => setDraft({ ...draft, minutes: e.target.value })} /></label>
            <label className="grid gap-1 sm:col-span-2">Description<textarea maxLength={5000} className={inputClass} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
            <label className="grid gap-1">Preparation steps (one per line)<textarea className={inputClass} value={draft.steps} onChange={e => setDraft({ ...draft, steps: e.target.value })} /></label>
            <label className="grid gap-1">Instructions<textarea maxLength={10000} className={inputClass} value={draft.instructions} onChange={e => setDraft({ ...draft, instructions: e.target.value })} /></label>
         </fieldset>
         <fieldset disabled={save.isPending} className="space-y-2">
            <legend className="font-medium">Ingredients</legend>
            {draft.ingredients.map((item, index) => <div key={index} className="flex flex-wrap items-center gap-2">
               <input required aria-label={`Ingredient ${index + 1} name`} placeholder="Name" maxLength={160} className={inputClass} value={item.name} onChange={e => changeIngredient(index, { name: e.target.value })} />
               <input type="number" min={0} max={1000000} step="0.001" aria-label={`Ingredient ${index + 1} quantity`} placeholder="Qty" className={`${inputClass} w-24`} value={item.quantity ?? ''} onChange={e => changeIngredient(index, { quantity: e.target.value === '' ? null : Number(e.target.value) })} />
               <input aria-label={`Ingredient ${index + 1} unit`} placeholder="Unit" maxLength={40} className={`${inputClass} w-28`} value={item.unit ?? ''} onChange={e => changeIngredient(index, { unit: e.target.value || null })} />
               <Button variant="ghost" type="button" onClick={() => setDraft(current => ({ ...current, ingredients: current.ingredients.filter((_, i) => i !== index) }))}>Remove</Button>
            </div>)}
            <Button type="button" variant="outline" disabled={draft.ingredients.length >= 100} onClick={() => setDraft(current => ({ ...current, ingredients: [...current.ingredients, { name: '' }] }))}>Add ingredient</Button>
         </fieldset>
         <div className="flex gap-2"><Button type="submit" disabled={save.isPending || conflict}>{save.isPending ? 'Saving…' : 'Save meal'}</Button>
            <Button type="button" variant="outline" disabled={save.isPending} onClick={() => setEditing(undefined)}>Cancel</Button></div>
      </form>}
      <section className="glass-panel space-y-4 p-5">
         <div className="flex flex-wrap gap-2">
            <input aria-label="Search meals" placeholder="Search meals" maxLength={100} className={inputClass} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            <select aria-label="Meal category" className={inputClass} value={category} onChange={e => { setCategory(e.target.value as Category | ''); setPage(1); }}>
               <option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}
            </select>
         </div>
         {meals.isPending ? <AppLoadingState message="Loading catalogue…" /> : meals.isError ? <div role="alert">
            <p>Unable to load the food catalogue.</p><Button onClick={() => void meals.refetch()}>Retry</Button>
         </div> : meals.data.data.length ? <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead><tr className="border-b"><th className="p-3">Meal</th><th className="p-3">Category</th><th className="p-3">Action</th></tr></thead>
            <tbody>{meals.data.data.map(meal => <tr key={meal.id} className="border-b">
               <td className="p-3">{meal.name}</td><td className="p-3 capitalize">{meal.category}</td>
               <td className="p-3"><Button variant="outline" disabled={save.isPending} onClick={() => open(meal)}>Edit</Button></td>
            </tr>)}</tbody>
         </table></div> : <p>No meals match these filters.</p>}
         {!!meals.data && meals.data.meta.last_page > 1 && <nav aria-label="Catalogue pages" className="admin-pagination">
            <Button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>Page {page} of {meals.data.meta.last_page}</span>
            <Button disabled={page >= meals.data.meta.last_page} onClick={() => setPage(page + 1)}>Next</Button>
         </nav>}
      </section>
   </main>;
}
