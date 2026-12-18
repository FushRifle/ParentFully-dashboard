import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Ellipsis, Eye, Pencil, Plus, Utensils, Search } from 'lucide-react';
import { api } from '@/lib';
import { usePageSearch } from '@/lib/context/searchContext';
import type { PaginationMeta } from '@/types/api';
import { AppLoadingState } from '@/components/shared/app-loading-state';
import { FilterSelect } from '@/components/shared/filter-select';
import { TableExport } from '@/components/shared/table-export';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableHead, TableHeader, TableCell, TableRow } from '@/components/ui/table';
import { MealEditor } from '@/components/food-menu/meal-editor';
import { MealPhoto } from '@/components/food-menu/meal-photo';
import { categories, mealPath, type Meal } from '@/components/food-menu/model';

export default function FoodMenu() {
   const { search, setSearch, clearSearch } = usePageSearch();
   const [category, setCategory] = useState('all');
   const [preview, setPreview] = useState<Meal | null>(null);
   const [editing, setEditing] = useState<Meal | null>(null);
   const term = search.trim().slice(0, 100);
   const [cursor, setCursor] = useState({ term, category, page: 1 });
   const page = cursor.term === term && cursor.category === category ? cursor.page : 1;
   const meals = useQuery({
      queryKey: ['admin-food-menu', page, category, term],
      queryFn: async ({ signal }) =>
         (
            await api.get<{ data: Meal[]; meta: PaginationMeta }>(mealPath, {
               params: {
                  page,
                  per_page: 20,
                  category: category === 'all' ? undefined : category,
                  search: term || undefined,
               },
               signal,
            })
         ).data,
   });
   const rows = meals.data?.data ?? [];
   const meta = meals.data?.meta;
   if (editing) return <MealEditor editing={editing} onClose={() => setEditing(null)} />;
   return (
      <main className="admin-page space-y-5">
         <section className="glass-panel glass-hero">
            <div className="relative z-10 space-y-5">
               <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                     <span className="grid size-11 shrink-0 place-items-center rounded-2xl border border-orange-400/25 bg-orange-400/10 text-orange-500">
                        <Utensils size={21} />
                     </span>
                     <div>
                        <div className="flex items-center gap-3">
                           <h1 className="text-xl font-semibold">Meal catalogue</h1>
                           {meta && <Badge variant="secondary">{meta.total.toLocaleString()} meals</Badge>}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                           Recipes available to families in the meal planner
                        </p>
                     </div>
                  </div>
                  <Link className={buttonVariants()} href="/food-menu/add">
                     <Plus size={16} />
                     Add meal
                  </Link>
               </div>
               <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                  <div className="relative min-w-0 flex-1 basis-56">
                     <Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                        size={16}
                     />
                     <Input
                        className="pl-9"
                        aria-label="Search meals"
                        placeholder="Search meals"
                        maxLength={100}
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                     />
                  </div>
                  <div className="w-44">
                     <FilterSelect value={category} onChange={(e) => setCategory(e.target.value)}>
                        <option value="all">All categories</option>
                        {categories.map((key) => (
                           <option key={key} value={key}>
                              {key[0].toUpperCase() + key.slice(1)}
                           </option>
                        ))}
                     </FilterSelect>
                  </div>
                  {(term || category !== 'all') && (
                     <Button
                        variant="ghost"
                        onClick={() => {
                           clearSearch();
                           setCategory('all');
                           setCursor({ term: '', category: 'all', page: 1 });
                        }}
                     >
                        Clear filters
                     </Button>
                  )}
                  {!!rows.length && (
                     <TableExport
                        rows={rows}
                        filename={'food-menu-' + page}
                        title="Meal catalogue"
                        columns={[
                           { key: 'name', label: 'Meal' },
                           { key: 'category', label: 'Category' },
                           { key: 'servings', label: 'Servings' },
                           { key: 'prep_minutes', label: 'Prep minutes' },
                           {
                              key: 'ingredients',
                              label: 'Ingredients',
                              value: (row) => row.ingredients?.map((item) => item.name).join(', ') ?? '',
                           },
                        ]}
                     />
                  )}
               </div>
            </div>
         </section>
         <section className="glass-panel glass-table">
            {meals.isPending ? (
               <AppLoadingState message="Loading meals…" />
            ) : meals.isError ? (
               <div className="admin-empty-state" role="alert">
                  Unable to load meals.{' '}
                  <Button variant="outline" onClick={() => void meals.refetch()}>
                     Retry
                  </Button>
               </div>
            ) : !rows.length ? (
               <div className="admin-empty-state">No meals found.</div>
            ) : (
               <Table>
                  <TableHeader>
                     <TableRow>
                        {['Meal', 'Category', 'Ingredients', 'Servings', 'Prep time', 'Actions'].map(
                           (label) => (
                              <TableHead key={label}>{label}</TableHead>
                           ),
                        )}
                     </TableRow>
                  </TableHeader>
                  <TableBody>
                     {rows.map((meal) => (
                        <TableRow key={meal.id}>
                           <TableCell>
                              <div className="flex items-center gap-3 py-1">
                                 <MealPhoto {...meal} />
                                 <div className="max-w-xs whitespace-normal">
                                    <strong className="font-semibold">{meal.name}</strong>
                                    {meal.description && (
                                       <p className="line-clamp-1 text-xs text-muted-foreground">
                                          {meal.description}
                                       </p>
                                    )}
                                 </div>
                              </div>
                           </TableCell>
                           <TableCell>
                              <Badge variant="secondary" className="capitalize">
                                 {meal.category}
                              </Badge>
                           </TableCell>
                           <TableCell>{meal.ingredients?.length ?? 0}</TableCell>
                           <TableCell>{meal.servings ?? '—'}</TableCell>
                           <TableCell>
                              {meal.prep_minutes == null ? '—' : meal.prep_minutes + ' min'}
                           </TableCell>
                           <TableCell>
                              <DropdownMenu>
                                 <DropdownMenuTrigger
                                    aria-label={'Actions for ' + meal.name}
                                    className={buttonVariants({ variant: 'outline', size: 'icon-sm' })}
                                 >
                                    <Ellipsis size={16} />
                                 </DropdownMenuTrigger>
                                 <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => setPreview(meal)}>
                                       <Eye size={15} /> View recipe
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => setEditing(meal)}>
                                       <Pencil size={15} /> Edit meal
                                    </DropdownMenuItem>
                                 </DropdownMenuContent>
                              </DropdownMenu>
                           </TableCell>
                        </TableRow>
                     ))}
                  </TableBody>
               </Table>
            )}
         </section>
         <Dialog open={!!preview} onOpenChange={open => { if (!open) setPreview(null); }}>
            {preview && (
               <DialogContent className="max-h-[85vh] overflow-y-auto">
                  <DialogTitle>{preview.name}</DialogTitle>
                  <DialogDescription className="capitalize">{preview.category}</DialogDescription>
                  <MealPhoto {...preview} large />
                  {preview.description && <p className="text-sm">{preview.description}</p>}
                  {!!preview.ingredients?.length && (
                     <section>
                        <h3 className="font-semibold">Ingredients</h3>
                        <ul className="list-disc pl-5 text-sm">
                           {preview.ingredients.map((item, i) => (
                              <li key={i}>{[item.quantity, item.unit, item.name].filter(v => v != null).join(' ')}</li>
                           ))}
                        </ul>
                     </section>
                  )}
                  {!!preview.preparation_steps?.length && (
                     <section>
                        <h3 className="font-semibold">Preparation</h3>
                        <ol className="list-decimal pl-5 text-sm">
                           {preview.preparation_steps.map((step, i) => <li key={i}>{step}</li>)}
                        </ol>
                     </section>
                  )}
                  {preview.instructions && <p className="whitespace-pre-line text-sm">{preview.instructions}</p>}
                  <Button onClick={() => { setEditing(preview); setPreview(null); }}>
                     <Pencil size={14} /> Edit meal
                  </Button>
               </DialogContent>
            )}
         </Dialog>
         {meta && meta.last_page > 1 && (
            <nav className="admin-pagination" aria-label="Meal pages">
               <Button
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setCursor({ term, category, page: page - 1 })}
               >
                  Previous
               </Button>
               <span>
                  Page {page} of {meta.last_page}
               </span>
               <Button
                  variant="outline"
                  disabled={page >= meta.last_page}
                  onClick={() => setCursor({ term, category, page: page + 1 })}
               >
                  Next
               </Button>
            </nav>
         )}
      </main>
   );
}
