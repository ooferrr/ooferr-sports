import { getPosts } from "@/lib/data";
import { PostCard } from "@/components/ui";

export default async function News() {
  const posts = await getPosts("news");
  return <div className="page"><h1>News</h1><div className="grid">{posts.map((p) => <PostCard key={p.id} p={p} />)}{!posts.length && <p className="mu">No news yet.</p>}</div></div>;
}
