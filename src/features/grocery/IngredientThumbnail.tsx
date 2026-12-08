import React from 'react';
import { BasketBagIcon } from '../../components/ui/ModernIcons';
import { useResolvedMealImage } from '../meal-plan/useResolvedMealImage';

interface IngredientThumbnailProps {
  name: string;
  imageUrl?: string;
  size?: number;
}

export function IngredientThumbnail({
  name,
  imageUrl,
  size = 44,
}: IngredientThumbnailProps) {
  const resolvedUrl = useResolvedMealImage(imageUrl);
  const style: React.CSSProperties = {
    width: `${size}px`,
    height: `${size}px`,
  };

  return (
    <div className="fm-ing-thumb" style={style} aria-hidden="true">
      {resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt={name}
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          className="fm-ing-thumb-img"
        />
      ) : (
        <BasketBagIcon size={Math.max(16, Math.round(size * 0.42))} />
      )}
    </div>
  );
}
