import { useRouter } from 'next/router';
import { MealEditor } from '@/components/food-menu/meal-editor';

export default function AddMealPage() {
   const router = useRouter();
   return <MealEditor onClose={() => void router.push('/food-menu')} />;
}
