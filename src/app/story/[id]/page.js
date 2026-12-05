import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost } from "@/lib/data";
import { fmtDay, crestUrl } from "@/lib/format";
import { Paras } from "@/components/ui";

export default async function Story({ params }) {
  const { id } = await params;
  const p = await getPost(id);
  if (!p || p.type !== "news" || p.status !== "published") notFound();
  return (
    <div className="page"><div className="story">
      <Link href="/news" className="mu">Back to news</Link>
      <h1 style={{ marginTop: 8 }}>{p.title}</h1>
      <div className="mu">{p.author ? `By ${p.author}` : "Ooferr Sports"} · {fmtDay(p.published_at || p.created_at)}</div>
      {crestUrl(p.image_path) && <img className="pimg big" src={crestUrl(p.image_path)} alt="" />}
      <Paras text={p.body} />
    </div></div>
  );
}
