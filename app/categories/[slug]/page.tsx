import { supabaseServer } from '../../../lib/supabase';
import Link from 'next/link';
import { PostWithCategories } from '../../../types/post';
import { Category } from '../../../types/category';

interface Props { params: { slug: string } }
export const dynamic = 'force-dynamic';

export default async function CategoryPage({ params }: Props) {
  const { data: catData, error: catError } = await supabaseServer
    .from('categories')
    .select('*')
    .eq('slug', params.slug)
    .single();
  if (catError) return <main className="text-sm text-red-600">分类加载失败: {catError.message}</main>;
  const category = catData as Category | null;
  if (!category) return <main className="text-sm text-gray-500">未找到该分类</main>;

  const { data: postsData, error: postsError } = await supabaseServer
    .from('post_categories')
    .select('posts(*)')
    .eq('category_id', category.id);
  if (postsError) return <main className="text-sm text-red-600">文章加载失败: {postsError.message}</main>;
  // postsData: array of { posts: {...} }
  const posts = (postsData as any[]).map(r => r.posts).filter(Boolean) as PostWithCategories[];

  return (
    <main className="space-y-6">
      <h2 className="text-xl font-semibold">分类：{category.name}</h2>
      <p className="text-xs text-gray-500">{category.slug}</p>
      <ul className="divide-y divide-gray-200">
        {posts.map(p => (
          <li key={p.id} className="py-3">
            <h3 className="text-lg font-medium mb-1">
              <Link href={`/posts/${p.slug}`} className="text-gray-900 hover:text-brand-500">{p.title}</Link>
            </h3>
            {p.excerpt && <p className="text-sm text-gray-700 mb-1">{p.excerpt}</p>}
            <div className="text-xs text-gray-500">{p.created_at ? new Date(p.created_at).toLocaleString() : ''}</div>
          </li>
        ))}
        {!posts.length && <li className="py-6 text-center text-sm text-gray-500">该分类暂无文章</li>}
      </ul>
      <p><Link href="/categories" className="text-brand-500 hover:underline text-sm">返回分类列表</Link></p>
    </main>
  );
}
