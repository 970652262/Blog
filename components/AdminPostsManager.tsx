"use client";
import { useEffect, useState } from 'react';
import { supabaseClient as supabase } from '../lib/supabase';
import { PostWithCategories } from '../types/post';
import { Category } from '../types/category';

interface EditablePost extends PostWithCategories {
  _editing?: boolean;
  _categories?: string[]; // selected category ids
}

export default function AdminPostsManager() {
  const [posts, setPosts] = useState<EditablePost[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [catBusy, setCatBusy] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data: catData } = await supabase.from('categories').select('id,name,slug').order('name');
    const { data, error } = await supabase
      .from('posts')
      .select('*, post_categories(categories(id,name,slug))')
      .order('created_at', { ascending: false });
    if (error) {
      setError(error.message); setLoading(false); return;
    }
    const list = (data as PostWithCategories[]).map(p => ({
      ...p,
      _editing: false,
      _categories: p.post_categories?.map(pc => pc.categories.id) || []
    }));
    setCategories((catData as Category[]) || []);
    setPosts(list);
    setLoading(false);
  }

  function slugify(name: string) {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  async function createCategory() {
    if (!newCatName.trim()) return;
    setCatBusy(true); setCatError(null);
    const name = newCatName.trim();
    const slug = slugify(name);
    // optimistic add
    const optimistic: Category = { id: 'temp-' + Date.now(), name, slug } as any;
    setCategories(cs => [...cs, optimistic]);
    setNewCatName('');
    const { data, error } = await supabase.from('categories').insert({ name, slug }).select('id,name,slug').single();
    if (error) {
      setCatError('分类创建失败: ' + error.message);
      // rollback optimistic
      setCategories(cs => cs.filter(c => c.id !== optimistic.id));
    } else if (data) {
      setCategories(cs => cs.map(c => c.id === optimistic.id ? data as Category : c));
    }
    setCatBusy(false);
  }

  async function deleteCategory(id: string) {
    if (!confirm('确认删除该分类？')) return;
    // ensure not used by any editing posts
    const used = posts.some(p => p._categories?.includes(id));
    if (used) {
      alert('该分类正在被文章使用，请先取消关联。');
      return;
    }
    setCatBusy(true); setCatError(null);
    const prev = categories;
    setCategories(cs => cs.filter(c => c.id !== id));
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) {
      setCatError('删除失败: ' + error.message);
      setCategories(prev); // rollback
    }
    setCatBusy(false);
  }

  useEffect(() => { load(); }, []);

  // 切换文章编辑状态
  function toggleEdit(id: string) {
    setPosts(ps => ps.map(p => p.id === id ? { ...p, _editing: !p._editing } : p));
  }

  // 更新文章字段
  function updateField(id: string, field: keyof PostWithCategories, value: any) {
    setPosts(ps => ps.map(p => p.id === id ? { ...p, [field]: value } : p));
  }

  // 切换文章分类
  function toggleCategory(postId: string, catId: string) {
    setPosts(ps => ps.map(p => p.id === postId ? {
      ...p,
      _categories: p._categories?.includes(catId)
        ? p._categories.filter(c => c !== catId)
        : [...(p._categories || []), catId]
    } : p));
  }

  // 保存文章
  async function savePost(p: EditablePost) {
    setBusyId(p.id);
    // Update post basic fields
    const { error: updError } = await supabase
      .from('posts')
      .update({ title: p.title, content: p.content, excerpt: p.excerpt, is_public: p.is_public, published: p.published })
      .eq('id', p.id);
    if (updError) { setError('更新失败: ' + updError.message); setBusyId(null); return; }
    // Reset categories: delete existing then insert new
    if (p._categories) {
      const { error: delError } = await supabase.from('post_categories').delete().eq('post_id', p.id);
      if (delError) { setError('分类删除失败: ' + delError.message); setBusyId(null); return; }
      if (p._categories.length) {
        const rows = p._categories.map(cid => ({ post_id: p.id, category_id: cid }));
        const { error: insError } = await supabase.from('post_categories').insert(rows);
        if (insError) { setError('分类关联失败: ' + insError.message); setBusyId(null); return; }
      }
    }
    setPosts(ps => ps.map(x => x.id === p.id ? { ...x, _editing: false } : x));
    setBusyId(null);
  }

  async function deletePost(id: string) {
    if (!confirm('确认删除该文章？')) return;
    setBusyId(id);
    const { error: delError } = await supabase.from('posts').delete().eq('id', id);
    if (delError) { setError('删除失败: ' + delError.message); setBusyId(null); return; }
    setPosts(ps => ps.filter(p => p.id !== id));
    setBusyId(null);
  }

  if (loading) return <div className="text-sm text-gray-500">加载文章...</div>;
  if (error) return <div className="text-sm text-red-600">{error}</div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium">文章管理</h3>
      <ul className="divide-y divide-gray-200">
        {posts.map(p => (
          <li key={p.id} className="py-4 space-y-2">
            {!p._editing && (
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-gray-100">{p.title}</h4>
                  <p className="text-xs text-gray-500">{p.slug}</p>
                  {p.excerpt && <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">{p.excerpt}</p>}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.post_categories?.map(pc => (
                      <span key={pc.categories.id} className="rounded bg-gray-100 dark:bg-gray-700 px-2 py-0.5 text-[11px] text-gray-700 dark:text-gray-200">{pc.categories.name}</span>
                    ))}
                    {!p.post_categories?.length && <span className="text-[11px] text-gray-400">无分类</span>}
                  </div>
                  <p className="mt-1 text-[11px] text-gray-400">{p.created_at ? new Date(p.created_at).toLocaleString() : ''}</p>
                </div>
                <div className="flex flex-col gap-1">
                  <button onClick={() => toggleEdit(p.id)} className="px-2 py-1 text-xs bg-brand-500 text-white rounded">编辑</button>
                  <button disabled={busyId === p.id} onClick={() => deletePost(p.id)} className="px-2 py-1 text-xs rounded bg-red-600 text-white disabled:opacity-50">删除</button>
                </div>
              </div>
            )}
            {p._editing && (
              <div className="space-y-2">
                <input value={p.title} onChange={e => updateField(p.id, 'title', e.target.value)} className="w-full rounded border border-gray-300 px-2 py-1 text-sm" />
                <textarea value={p.excerpt || ''} onChange={e => updateField(p.id, 'excerpt', e.target.value)} rows={2} className="w-full rounded border border-gray-300 px-2 py-1 text-sm" placeholder="摘要" />
                <textarea value={p.content} onChange={e => updateField(p.id, 'content', e.target.value)} rows={6} className="w-full rounded border border-gray-300 px-2 py-1 text-sm" />
                <div className="flex items-center gap-4 text-xs text-gray-600">
                  <label className="flex items-center gap-1">
                    <input type="checkbox" checked={!!p.published} onChange={e => updateField(p.id, 'published', e.target.checked)} />已发布
                  </label>
                  <label className="flex items-center gap-1">
                    <input type="checkbox" disabled={!p.published} checked={!!p.is_public} onChange={e => updateField(p.id, 'is_public', e.target.checked)} />公开
                  </label>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium text-gray-700">分类</p>
                    <div className="flex items-center gap-2">
                      <input
                        value={newCatName}
                        onChange={e => setNewCatName(e.target.value)}
                        placeholder="新分类"
                        className="rounded border border-gray-300 px-2 py-0.5 text-[11px]"
                      />
                      <button disabled={catBusy} onClick={createCategory} className="px-2 py-1 text-[11px] rounded bg-brand-600 text-white disabled:opacity-50">添加</button>
                    </div>
                  </div>
                  {catError && <p className="text-[11px] text-red-600">{catError}</p>}
                  <div className="flex flex-wrap gap-2">
                    {categories.map(c => {
                      const active = p._categories?.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleCategory(p.id, c.id)}
                          className={`rounded border px-2 py-1 text-[11px] font-medium ${active ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-gray-300 hover:border-brand-500 text-gray-600'}`}
                        >{c.name}</button>
                      );
                    })}
                    {!categories.length && <span className="text-[11px] text-gray-400">暂无分类</span>}
                  </div>
                  {!!categories.length && (
                    <div className="flex flex-wrap gap-1">
                      {categories.map(c => (
                        <button key={c.id} disabled={catBusy} onClick={() => deleteCategory(c.id)} className="text-[10px] px-1 py-0.5 rounded border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-40">删:{c.name}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button disabled={busyId === p.id} onClick={() => savePost(p)} className="px-3 py-1 text-xs rounded bg-brand-600 text-white disabled:opacity-50">保存</button>
                  <button disabled={busyId === p.id} onClick={() => toggleEdit(p.id)} className="px-3 py-1 text-xs rounded bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-200">取消</button>
                </div>
              </div>
            )}
          </li>
        ))}
        {!posts.length && <li className="py-6 text-center text-sm text-gray-500">暂无文章</li>}
      </ul>
    </div>
  );
}
