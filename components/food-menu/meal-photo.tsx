import { useState } from 'react';
import { Utensils } from 'lucide-react';
import { API_ORIGIN } from '@/config';
import photos from './photos.json';

type PhotoProps = {
   name: string;
   slug?: string | null;
   photo_url?: string | null;
   image_url?: string | null;
   large?: boolean;
};

const normalize = (name: string) =>
   name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');

export function MealPhoto({ name, slug, photo_url, image_url, large }: PhotoProps) {
   const photo =
      photos.find((item) => item.slug === slug) ??
      photos.find((item) => normalize(item.name) === normalize(name));
   const url = photo_url || image_url;
   const remote = url && (/^https?:\/\//i.test(url) ? url : API_ORIGIN + '/' + url.replace(/^\/+/, ''));
   const [failed, setFailed] = useState<string>();
   const useRemote = remote && remote !== failed;
   const src = useRemote ? remote : photo && '/food-menu/' + photo.filename;
   const size = large ? 'aspect-[4/3] w-full rounded-2xl' : 'size-14 shrink-0 rounded-xl';
   if (!src)
      return (
         <div
            className={size + ' grid place-items-center bg-muted text-muted-foreground'}
            aria-label="No meal photo"
         >
            <Utensils size={large ? 36 : 18} />
         </div>
      );
   const image = (
      <img
         src={src}
         alt={name}
         loading={large ? 'eager' : 'lazy'}
         referrerPolicy="no-referrer"
         onError={() => setFailed(src)}
         className={size + ' object-cover'}
      />
   );
   if (useRemote || !photo) return image;
   const attribution = photo.title + ' by ' + photo.creator + ' · ' + photo.license + ' · ' + photo.changes;
   if (!large)
      return (
         <a href={photo.source} target="_blank" rel="noreferrer" title={attribution} className="shrink-0">
            {image}
         </a>
      );
   return (
      <figure>
         {image}
         <figcaption className="mt-2 text-xs text-muted-foreground">
            <a className="underline" href={photo.source} target="_blank" rel="noreferrer">
               {photo.title}
            </a>{' '}
            · {photo.creator} ·{' '}
            <a
               className="underline"
               href={photo.license_url ?? photo.source}
               target="_blank"
               rel="noreferrer"
            >
               {photo.license}
            </a>{' '}
            · {photo.changes}
         </figcaption>
      </figure>
   );
}
