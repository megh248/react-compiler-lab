// MANUAL VERSION: the same dashboard, optimised by hand with useMemo / useCallback / memo.
// This is what most teams write today, and what the React Compiler aims to make unnecessary.
import { Profiler, memo, useCallback, useMemo, useState } from 'react';
import { products, type Product, type SortKey } from '../../data';
import { onRowRender } from '../../metrics';

const priceFormatter = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const formatPrice = (value: number) => priceFormatter.format(value);

const ProductRow = memo(function ProductRow({ product, selected, onSelect }: { product: Product; selected: boolean; onSelect: (id: number) => void }) {
  return (
    <Profiler id="row" onRender={onRowRender}>
      <tr className={selected ? 'selected' : ''} onClick={() => onSelect(product.id)}>
        <td>{product.name}</td>
        <td>{product.category}</td>
        <td className="num">{formatPrice(product.price)}</td>
        <td className="num">{product.stock}</td>
        <td className="num">{product.rating.toFixed(1)}</td>
      </tr>
    </Profiler>
  );
});

const Stats = memo(function Stats({ items }: { items: Product[] }) {
  const { totalStock, inventoryValue, avgRating } = useMemo(() => {
    const totalStock = items.reduce((sum, p) => sum + p.stock, 0);
    const inventoryValue = items.reduce((sum, p) => sum + p.price * p.stock, 0);
    const avgRating = items.length ? items.reduce((sum, p) => sum + p.rating, 0) / items.length : 0;
    return { totalStock, inventoryValue, avgRating };
  }, [items]);
  return (
    <div className="stats">
      <div><span>Products</span><strong>{items.length}</strong></div>
      <div><span>Units in stock</span><strong>{totalStock.toLocaleString('en-IN')}</strong></div>
      <div><span>Inventory value</span><strong>{formatPrice(inventoryValue)}</strong></div>
      <div><span>Avg rating</span><strong>{avgRating.toFixed(2)}</strong></div>
    </div>
  );
});

export default function Dashboard() {
  const [note, setNote] = useState('');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const visible = useMemo(
    () =>
      products
        .filter((p) => p.name.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => (sortKey === 'name' ? a.name.localeCompare(b.name) : b[sortKey] - a[sortKey]))
        .slice(0, 400),
    [query, sortKey],
  );

  const handleSelect = useCallback((id: number) => setSelectedId(id), []);

  return (
    <div className="dashboard">
      <div className="controls">
        <label>
          Quick note <small>(unrelated state)</small>
          <input data-bench="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Type here…" />
        </label>
        <label>
          Search
          <input data-bench="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. Pro" />
        </label>
        <label>
          Sort by
          <select data-bench="sort" value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)}>
            <option value="name">Name</option>
            <option value="price">Price</option>
            <option value="rating">Rating</option>
          </select>
        </label>
      </div>
      <Stats items={visible} />
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Products">
      <table>
        <thead>
          <tr><th>Name</th><th>Category</th><th className="num">Price</th><th className="num">Stock</th><th className="num">Rating</th></tr>
        </thead>
        <tbody>
          {visible.map((p) => (
            <ProductRow key={p.id} product={p} selected={p.id === selectedId} onSelect={handleSelect} />
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
