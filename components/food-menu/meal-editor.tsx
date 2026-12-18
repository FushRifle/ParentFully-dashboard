import { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/lib';
import { Button } from '@/components/ui/button';
import { MealPhoto } from './meal-photo';
import photos from './photos.json';
import { categories, mealPath, type Category, type Ingredient, type Meal } from './model';

const initial = {
   name: '',
   category: 'breakfast' as Category,
   description: '',
   steps: '',
   instructions: '',
   servings: '',
   minutes: '',
   ingredients: [] as Ingredient[],
};

export function MealEditor({ editing: meal, onClose }: { editing?: Meal; onClose: () => void }) {
   const client = useQueryClient();
   const [conflict, setConflict] = useState(false);
   const [draft, setDraft] = useState(() =>
      meal
         ? {
              name: meal.name,
              category: meal.category,
              description: meal.description ?? '',
              steps: meal.preparation_steps?.join('\n') ?? '',
              instructions: meal.instructions ?? '',
              servings: meal.servings?.toString() ?? '',
              minutes: meal.prep_minutes?.toString() ?? '',
              ingredients: meal.ingredients ?? [],
           }
         : initial,
   );
   const save = useMutation({
      mutationFn: async () => {
         const input = {
            name: draft.name.trim(),
            category: draft.category,
            description: draft.description.trim() || null,
            preparation_steps: draft.steps
               .split('\n')
               .map((step) => step.trim())
               .filter(Boolean),
            instructions: draft.instructions.trim() || null,
            ingredients: draft.ingredients,
            servings: draft.servings ? Number(draft.servings) : null,
            prep_minutes: draft.minutes ? Number(draft.minutes) : null,
         };
         if (meal) await api.put(`${mealPath}/${meal.id}`, { ...input, version: meal.version });
         else await api.post(mealPath, input);
      },
      onSuccess: async () => {
         await client.invalidateQueries({ queryKey: ['admin-food-menu'] });
         onClose();
      },
      onError: (error) => {
         if (isAxiosError(error) && error.response?.status === 409) {
            setConflict(true);
            void client.invalidateQueries({ queryKey: ['admin-food-menu'] });
         }
      },
   });
   function submit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (!draft.name.trim() || save.isPending || conflict) return;
      save.mutate();
   }
   function changeIngredient(index: number, values: Partial<Ingredient>) {
      setDraft((current) => ({
         ...current,
         ingredients: current.ingredients.map((item, i) => (index === i ? { ...item, ...values } : item)),
      }));
   }
   const inputClass = 'min-w-0 rounded-lg border border-border bg-background px-3 py-2';
   const message = isAxiosError(save.error) && save.error.response?.data?.message;
   const unsupported =
      !meal && isAxiosError(save.error) && [404, 405].includes(save.error.response?.status ?? 0);
   return (
      <main className="admin-page space-y-5">
         <Button variant="ghost" disabled={save.isPending} onClick={onClose}>
            <ArrowLeft size={16} /> Food Menu
         </Button>
         <form onSubmit={submit} className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="glass-panel min-w-0 space-y-5 p-6 text-sm">
               <h1 className="text-xl font-semibold">{meal ? 'Edit meal' : 'Add meal'}</h1>
               {save.isError && (
                  <p role="alert" className="text-destructive">
                     {conflict
                        ? 'This meal changed. Return to Food Menu and reopen it to review the latest version.'
                        : unsupported
                          ? 'This server does not support creating catalogue meals yet. Your draft is still here.'
                          : message || 'Unable to save this meal.'}
                  </p>
               )}
               <fieldset disabled={save.isPending} className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1">
                     Name
                     <input
                        required
                        maxLength={160}
                        placeholder="Meal name"
                        className={inputClass}
                        value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                     />
                  </label>
                  <label className="grid gap-1">
                     Category
                     <select
                        className={inputClass}
                        value={draft.category}
                        onChange={(e) => setDraft({ ...draft, category: e.target.value as Category })}
                     >
                        {categories.map((value) => (
                           <option key={value} value={value}>
                              {value[0].toUpperCase() + value.slice(1)}
                           </option>
                        ))}
                     </select>
                  </label>
                  <label className="grid gap-1">
                     Servings
                     <input
                        type="number"
                        min={1}
                        max={1000}
                        className={inputClass}
                        value={draft.servings}
                        onChange={(e) => setDraft({ ...draft, servings: e.target.value })}
                     />
                  </label>
                  <label className="grid gap-1">
                     Prep minutes
                     <input
                        type="number"
                        min={0}
                        max={10000}
                        className={inputClass}
                        value={draft.minutes}
                        onChange={(e) => setDraft({ ...draft, minutes: e.target.value })}
                     />
                  </label>
                  <label className="grid gap-1 sm:col-span-2">
                     Description
                     <textarea
                        maxLength={5000}
                        className={inputClass}
                        value={draft.description}
                        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                     />
                  </label>
                  <label className="grid gap-1">
                     Preparation steps (one per line)
                     <textarea
                        className={inputClass}
                        value={draft.steps}
                        onChange={(e) => setDraft({ ...draft, steps: e.target.value })}
                     />
                  </label>
                  <label className="grid gap-1">
                     Instructions
                     <textarea
                        maxLength={10000}
                        className={inputClass}
                        value={draft.instructions}
                        onChange={(e) => setDraft({ ...draft, instructions: e.target.value })}
                     />
                  </label>
               </fieldset>
               <fieldset disabled={save.isPending} className="space-y-3 border-t border-border pt-4">
                  <legend className="pr-3 text-base font-semibold">Ingredients</legend>
                  {draft.ingredients.map((item, index) => (
                     <div key={index} className="flex flex-wrap items-center gap-2">
                        <input
                           required
                           aria-label={`Ingredient ${index + 1} name`}
                           placeholder="Name"
                           maxLength={160}
                           className={inputClass}
                           value={item.name}
                           onChange={(e) => changeIngredient(index, { name: e.target.value })}
                        />
                        <input
                           type="number"
                           min={0}
                           max={1000000}
                           step="0.001"
                           aria-label={`Ingredient ${index + 1} quantity`}
                           placeholder="Qty"
                           className={`${inputClass} w-24`}
                           value={item.quantity ?? ''}
                           onChange={(e) =>
                              changeIngredient(index, {
                                 quantity: e.target.value === '' ? null : Number(e.target.value),
                              })
                           }
                        />
                        <input
                           aria-label={`Ingredient ${index + 1} unit`}
                           placeholder="Unit"
                           maxLength={40}
                           className={`${inputClass} w-28`}
                           value={item.unit ?? ''}
                           onChange={(e) => changeIngredient(index, { unit: e.target.value || null })}
                        />
                        <Button
                           variant="ghost"
                           type="button"
                           onClick={() =>
                              setDraft((current) => ({
                                 ...current,
                                 ingredients: current.ingredients.filter((_, i) => i !== index),
                              }))
                           }
                        >
                           Remove
                        </Button>
                     </div>
                  ))}
                  <Button
                     type="button"
                     variant="outline"
                     disabled={draft.ingredients.length >= 100}
                     onClick={() =>
                        setDraft((current) => ({
                           ...current,
                           ingredients: [...current.ingredients, { name: '' }],
                        }))
                     }
                  >
                     Add ingredient
                  </Button>
               </fieldset>
               <div className="flex justify-end gap-2 border-t border-border pt-5">
                  <Button type="submit" disabled={save.isPending || conflict || !draft.name.trim()}>
                     {save.isPending ? 'Saving…' : 'Save meal'}
                  </Button>
                  <Button type="button" variant="outline" disabled={save.isPending} onClick={() => onClose()}>
                     Cancel
                  </Button>
               </div>
            </section>
            <aside className="glass-panel space-y-4 p-5">
               <h2 className="font-semibold">Meal preview</h2>
               <MealPhoto {...meal} name={draft.name} large />
               <div>
                  <h3 className="break-words text-lg font-semibold">{draft.name || 'New meal'}</h3>
                  <p className="text-sm capitalize text-muted-foreground">
                     {draft.category}
                     {draft.minutes && ' · ' + draft.minutes + ' min'}
                     {draft.servings && ' · Serves ' + draft.servings}
                  </p>
               </div>
               {!meal && (
                  <div className="space-y-3 border-t border-border pt-4">
                     <p className="text-sm text-muted-foreground">
                        Choose a catalogue photo to fill in the matching meal name. Photos follow the meal
                        name.
                     </p>
                     <div className="grid grid-cols-3 gap-2">
                        {photos
                           .filter((item) => item.category === draft.category)
                           .map((item) => (
                              <button
                                 type="button"
                                 key={item.slug}
                                 disabled={save.isPending}
                                 title={item.name}
                                 onClick={() => setDraft({ ...draft, name: item.name })}
                                 className="rounded-lg text-left text-xs hover:underline"
                              >
                                 <img
                                    className="mb-1 aspect-square w-full rounded-lg object-cover"
                                    alt=""
                                    src={'/food-menu/' + item.filename}
                                 />
                                 {item.name}
                              </button>
                           ))}
                     </div>
                  </div>
               )}
            </aside>
         </form>
      </main>
   );
}
