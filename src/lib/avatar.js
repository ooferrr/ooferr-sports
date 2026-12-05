// Roblox headshot for a user ID (cached for an hour). Returns null if Roblox doesn't answer.
export async function avatarUrl(id) {
  if (!/^\d{1,18}$/.test(String(id))) return null;
  try {
    const r = await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${id}&size=150x150&format=Png&isCircular=false`, { next: { revalidate: 3600 } });
    if (!r.ok) return null;
    const u = (await r.json())?.data?.[0];
    return u?.state === "Completed" && u.imageUrl ? u.imageUrl : null;
  } catch { return null; }
}
