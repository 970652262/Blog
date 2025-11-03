"use client";
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabaseClient as supabase } from '../lib/supabase';
import { Category } from '../types/category';

const PAGE_SIZE = 15;
export default function RealtimeCategories({ initial, totalCount: initialTotal }: { initial: Category[]; totalCount?: number }) {
  const [categories, setCategories] = useState<Category[]>(initial);
  const [page, setPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(initial.length === PAGE_SIZE);
  const [totalCount, setTotalCount] = useState(initialTotal ?? initial.length);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel('realtime-categories')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, (payload: any) => {
        const newRecord: Category | null = payload.new as Category | null;
        const oldRecord: Category | null = payload.old as Category | null;
        setCategories(prev => {
          let next = prev.slice();
          switch (payload.eventType) {
            case 'INSERT':
              if (newRecord) {
                // Avoid duplicates
                if (!next.find(c => c.id === newRecord.id)) {
                  next = [...next, newRecord];
                  setTotalCount(c => c + 1);
                }
              }
              break;
            case 'UPDATE':
              if (newRecord) next = next.map(c => c.id === newRecord.id ? newRecord : c);
              break;
            case 'DELETE':
              if (oldRecord) {
                next = next.filter(c => c.id !== oldRecord.id);
                setTotalCount(c => Math.max(0, c - 1));
              }
              break;
          }
          return next.sort((a, b) => a.name.localeCompare(b.name));
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  // Infinite scroll sentinel
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          loadMore();
        }
      });
    }, { rootMargin: '200px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, page]);

  let pending = false;
  async function loadMore() {
    if (loadingMore || !hasMore) return;
    if (pending) return;
    pending = true;
    setLoadingMore(true);
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await supabase
      .from('categories')
      .select('id,name,slug,description,created_at')
      .order('name', { ascending: true })
      .range(from, to);
    if (!error && data) {
      setCategories(prev => {
        const incoming = data as Category[];
        const existingIds = new Set(prev.map(c => c.id));
        const filtered = incoming.filter(c => !existingIds.has(c.id));
        return [...prev, ...filtered].sort((a, b) => a.name.localeCompare(b.name));
      });
      setPage(p => p + 1);
      setHasMore((data as Category[]).length === PAGE_SIZE);
    }
    setLoadingMore(false);
    pending = false;
  }

  return (
    <div className="space-y-4">
      <div className="text-xs text-gray-500">当前显示 {categories.length} / 总计 {totalCount}</div>
      <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
        {categories.slice(0, page * PAGE_SIZE).map(c => (
          <li key={c.id} className="rounded border border-gray-200 bg-white p-4 shadow-sm hover:border-brand-500 dark:bg-gray-900 dark:border-gray-700">
            <Link href={`/categories/${c.slug}`} className="block">
              <h3 className="font-medium mb-1 text-gray-900 dark:text-gray-100">{c.name}</h3>
              <p className="text-xs text-gray-500">{c.slug}</p>
            </Link>
          </li>
        ))}
        {!categories.length && <li className="text-sm text-gray-500">暂无分类</li>}
      </ul>
      {hasMore && (
        <div className="flex justify-center">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="px-4 py-2 text-sm rounded bg-brand-600 hover:bg-brand-500 text-white disabled:opacity-50"
          >{loadingMore ? '加载中...' : '加载更多'}</button>
        </div>
      )}
      {hasMore && <div ref={sentinelRef} className="h-2" />}
    </div>
  );
}
