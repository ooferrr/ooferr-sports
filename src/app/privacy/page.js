import Contact from "@/components/Contact";

export const metadata = { title: "Privacy Policy | Ooferr Sports" };

export default function Privacy() {
  return (
    <div className="page"><div className="story">
      <h1>Privacy Policy</h1>
      <p className="mu">Last updated: 29 November 2026</p>
      <p>Ooferr Sports (“we”, “us”) runs a sports fan website with live scores, news and a free members area called Ooferr Sports+. This page explains what information we collect, why, and the choices you have.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>From Roblox when you sign in:</b> your Roblox user ID, username and display name. We only ask Roblox for the “openid” and “profile” permissions. We never receive your Roblox password, email address, Robux, or private messages, and we cannot take actions on your Roblox account.</li>
        <li><b>On our site:</b> your role (member or staff), the date you first signed in, and the date you last signed in.</li>
        <li><b>Staff only:</b> the news and broadcast entries they publish, and a log of staff actions (what was done and when).</li>
        <li><b>Technical data:</b> like most websites, our hosting provider keeps server logs that include IP addresses and basic device and browser details.</li>
      </ul>

      <h2>Why we use it</h2>
      <p>To sign you in, give you access to Sports+ content, show staff names on news they write, keep the site secure, and fix problems. We do not use your information for advertising, and we do not sell it.</p>

      <h2>Cookies</h2>
      <p>We use only the cookies needed to keep you signed in and to protect the sign-in process. We do not use advertising or analytics cookies. Videos on Sports+ are embedded from YouTube using its privacy-enhanced mode, but YouTube may still set its own cookies or collect data once you play a video. See Google’s privacy policy for details.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><b>Roblox</b>, which handles your sign-in.</li>
        <li><b>Vercel</b>, which hosts the website.</li>
        <li><b>Supabase</b>, which stores our database.</li>
        <li><b>YouTube (Google)</b>, which delivers the videos on Sports+.</li>
      </ul>
      <p>These providers process data on our behalf under their own terms and privacy policies. We may also disclose information if the law requires it.</p>

      <h2>How long we keep it</h2>
      <p>We keep your profile for as long as you have an account with us. You can ask us to delete it at any time. When we delete a profile, news that a staff member wrote stays on the site but is no longer linked to their name.</p>

      <h2>Your choices</h2>
      <ul>
        <li>Ask us what we hold about you, or ask us to delete it, using the contact below.</li>
        <li>Review and remove apps you have authorized in your Roblox account settings. Removing Ooferr Sports there stops it from signing you in.</li>
      </ul>

      <h2>Children</h2>
      <p>Roblox only allows accounts that meet its age requirements to sign in to third-party apps, and Ooferr Sports is intended for those people. We do not knowingly collect information from children who are too young to use Roblox sign-in. If you think we have, contact us and we will delete it.</p>

      <h2>Nevada residents</h2>
      <p>We do not sell your personal information. If you live in Nevada and want to ask about how we handle your information, or make a request about it, contact us using the details below.</p>

      <h2>Changes</h2>
      <p>If we change this policy we will update the date at the top of this page.</p>

      <h2>Contact</h2>
      <p>Questions or requests: <Contact />.</p>
    </div></div>
  );
}
