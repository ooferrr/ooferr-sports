// Who can do what. "admin" is the old name for Head and is treated the same.
export const ROLE_LABEL = { member: "Sports+ member", news: "News", broadcaster: "Broadcaster", head: "Head", admin: "Head", owner: "Owner" };

const PERMS = {
  member: [],
  news: ["news"],                                   // post and delete news
  broadcaster: ["broadcasts"],                      // add and remove Sports+ broadcasts
  head: ["news", "broadcasts", "data"],             // both of the above, plus leagues, fixtures, standings, crests, imports
  admin: ["news", "broadcasts", "data"],
  owner: ["news", "broadcasts", "data", "owner"],   // everything, plus the Owner hub
};
export const can = (role, perm) => (PERMS[role] ?? []).includes(perm);
export const isStaff = (role) => (PERMS[role] ?? []).length > 0;
