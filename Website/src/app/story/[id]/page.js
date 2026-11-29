import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost } from "@/lib/data";
import { getUser } from "@/lib/session";
import { fmtDay } from "@/lib/format";
import { Paras } from "@/components/ui";

export default async function Story({ params }) {
  const { id } = await params;
  const [p, user] = await Promise.all([getPost(id), getUser()]);
  if (!p) notFound();
  if (p.status !== "published" && !(user && (user.role !== "member" || user.id === p.author_id))) notFound();
  return (
    <div className="page"><div className="story">
      <Link href={p.type === "news" ? "/news" : "/articles"} className="mu">Back</Link>
      <h1 style={{ marginTop: 8 }}>{p.title}</h1>
      <div className="mu">{p.type === "news" ? "News · Ooferr Sports" : `Article · ${p.author || "A fan"}`} · {fmtDay(p.published_at || p.created_at)}{p.status !== "published" ? ` · ${p.status}` : ""}</div>
      <Paras text={p.body} />
    </div></div>
  );
}
