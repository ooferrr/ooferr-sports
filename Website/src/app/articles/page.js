import Link from "next/link";
import { getPosts, getSettings } from "@/lib/data";
import { PostCard } from "@/components/ui";

export default async function Articles() {
  const [posts, s] = await Promise.all([getPosts("article"), getSettings()]);
  return (
    <div className="page"><h1>Articles</h1>
      <p className="mu">Written by Ooferr fans. {!s?.members_can_write && "Member articles are switched off right now."}</p>
      {s?.members_can_write && <Link className="btn" href="/write">Write an article</Link>}
      <div className="grid" style={{ marginTop: 16 }}>{posts.map((p) => <PostCard key={p.id} p={p} />)}{!posts.length && <p className="mu">No articles yet. Be the first to write one.</p>}</div>
    </div>
  );
}
