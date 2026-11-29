// Runs automatically before "npm run build". Prints where the build is running and stops
// with a plain-English message if the project was uploaded in a way Next.js cannot read.
import fs from "node:fs";

const must = ["package.json", "src/app/layout.js", "src/app/page.js", "src/components/Header.js", "src/lib/db.js", "src/auth.js"];
const missing = must.filter((f) => !fs.existsSync(f));

console.log("Build folder:", process.cwd());
console.log("src/app contains:", fs.existsSync("src/app") ? fs.readdirSync("src/app").join(", ") : "(folder not found)");

if (fs.existsSync("app")) {
  console.error("\nPROBLEM: there is a top-level 'app' folder next to 'src'. Next.js would use it and ignore 'src/app', " +
    "which causes the 'doesn't have a root layout' error. Delete that top-level 'app' folder.");
  process.exit(1);
}
if (missing.length) {
  console.error("\nPROBLEM: these files were not found: " + missing.join(", ") +
    "\nPackage.json must sit at the top of the folder Vercel builds, with 'src' next to it. " +
    "Either move the files up, or set Vercel > Settings > General > Root Directory to the folder that contains package.json.");
  process.exit(1);
}
console.log("Structure looks good.");
