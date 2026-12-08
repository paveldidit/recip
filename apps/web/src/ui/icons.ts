import {
  ChefHat, Croissant, Fish, Flame, Leaf, Moon, Pizza, Salad, Sandwich, Soup, Sun, Utensils, Wheat,
  type LucideIcon,
} from 'lucide-react';

/** Icons referenced by name from configuration (e.g. cuisines). Add new names here. */
export const namedIcons: Record<string, LucideIcon> = {
  ChefHat, Croissant, Fish, Flame, Leaf, Moon, Pizza, Salad, Sandwich, Soup, Sun, Utensils, Wheat,
};

export function iconByName(name: string | undefined): LucideIcon {
  return (name && namedIcons[name]) || ChefHat;
}
