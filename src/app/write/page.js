import Link from "next/link";
import { requireUser } from "@/lib/session";
import { getLeagues, getSettings, getMyPosts } from "@/lib/data";
import { submitArticle, deletePost } from "@/lib/actions";

export default async function Write() {
  const user = await requireUser();
  const [s, leagues, mine] = await Promise.all([getSettings(), getLeagues(), getMyPosts(user.id)]);
  if (!s?.members_can_write) return <div className="page"><h1>Articles</h1><p className="mu">Member articles are switched off right now.</p></div>;
  const review = s.review_articles && user.role === "member";
  return (
    <div className="page"><h1>Write an article</h1>
      <form action={submitArticle} className="card">
        <div className="row"><input name="title" placeholder="Headline" size={40} required />
          <select name="league_id"><option value="">All sports</option>{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
        <textarea name="body" rows={9} placeholder="Write your article. Leave a blank line between paragraphs." required />
        <button className="btn">{review ? "Submit for review" : "Publish"}</button>
      </form>
      <h2>Your articles</h2>
      {mine.map((p) => (
        <div className="fx" key={p.id}><span><Link href={`/story/${p.id}`}><b>{p.title}</b></Link> <span className="tag">{p.status}</span></span>
          <form action={deletePost}><input type="hidden" name="id" value={p.id} /><button className="btn sm del">Delete</button></form></div>
      ))}
      {!mine.length && <p className="mu">You haven’t written anything yet.</p>}
    </div>
  );
}
