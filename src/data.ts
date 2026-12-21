export type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
  rating: number;
};

const categories = ['Laptops', 'Phones', 'Audio', 'Cameras', 'Wearables', 'Gaming'];
const itemNames: Record<string, string> = { Laptops: 'Laptop', Phones: 'Phone', Audio: 'Earbuds', Cameras: 'Camera', Wearables: 'Watch', Gaming: 'Console' };
const adjectives = ['Pro', 'Air', 'Max', 'Mini', 'Ultra', 'Lite', 'Neo', 'Plus'];

// Deterministic pseudo-random generator so every run uses the same data.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const rand = rng(42);
export const products: Product[] = Array.from({ length: 2000 }, (_, i) => {
  const category = categories[Math.floor(rand() * categories.length)];
  return {
    id: i + 1,
    name: `${itemNames[category]} ${adjectives[Math.floor(rand() * adjectives.length)]} ${100 + i}`,
    category,
    price: Math.round(500 + rand() * 150000),
    stock: Math.floor(rand() * 500),
    rating: Math.round((2.5 + rand() * 2.5) * 10) / 10,
  };
});

export type SortKey = 'name' | 'price' | 'rating';
