import Link from "next/link";
import { notFound } from "next/navigation";
import { getBroadcast } from "@/lib/data";
import { getUser } from "@/lib/session";
import { doSignIn } from "@/lib/actions";
import { fmtDay, fmtTime } from "@/lib/format";

export default async function Watch({ params }) {
  const { id } = await params;
  const [b, user] = await Promise.all([getBroadcast(id), getUser()]);
  if (!b || !b.published) notFound();
  const locked = b.plus_only && !user;
  return (
    <div className="page">
      <Link href="/plus" className="mu">Back to Plus</Link>
      <h1 style={{ marginTop: 8 }}>{b.title}</h1>
      <div className="player">
        {locked ? (<div><p><span className="plus">Plus</span> content</p><form action={doSignIn}><button className="btn">Sign in with Roblox</button></form></div>)
          : b.youtube_id ? <iframe src={`https://www.youtube-nocookie.com/embed/${b.youtube_id}`} allowFullScreen title={b.title} />
          : <p>No YouTube video linked yet.</p>}
      </div>
      <p className="mu">{b.category} · {b.starts_at ? `${fmtDay(b.starts_at)} ${fmtTime(b.starts_at)}` : "Available now"}</p>
    </div>
  );
}
