export const categories = ['breakfast', 'lunch', 'dinner', 'snacks'] as const;
export type Category = (typeof categories)[number];
export type Ingredient = {
   name: string;
   quantity?: number | null;
   unit?: string | null;
   group?: string | null;
   food_group?: string | null;
};
export type Meal = {
   slug?: string | null;
   photo_url?: string | null;
   image_url?: string | null;
   id: number;
   version: number;
   name: string;
   category: Category;
   description: string | null;
   preparation_steps: string[] | null;
   instructions: string | null;
   ingredients: Ingredient[] | null;
   servings: number | null;
   prep_minutes: number | null;
};

export const mealPath = '/v1/admin/food-menu/meals';
