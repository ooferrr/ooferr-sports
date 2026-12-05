import Contact from "@/components/Contact";

export const metadata = { title: "Terms of Service | Ooferr Sports" };

export default function Terms() {
  return (
    <div className="page"><div className="story">
      <h1>Terms of Service</h1>
      <p className="mu">Last updated: 29 November 2026</p>
      <p>By using Ooferr Sports (“the site”), you agree to these terms. If you do not agree, please do not use the site.</p>

      <h2>Not affiliated with Roblox</h2>
      <p>Ooferr Sports is an independent fan site. It is not affiliated with, endorsed by, or sponsored by Roblox Corporation or YouTube. Roblox is used only to sign you in. Your use of Roblox is covered by Roblox’s own terms.</p>

      <h2>Your account</h2>
      <p>You sign in with your Roblox account. You are responsible for keeping that account secure and for what happens when you are signed in. Tell us if you think someone else has used your access.</p>

      <h2>Ooferr Sports+</h2>
      <p>Sports+ is free. We may add, change, move or remove Sports+ content, or change how Sports+ works, at any time and without notice. We do not promise that any broadcast, live stream or replay will be available, on time, or uninterrupted. Videos are hosted by YouTube and are also subject to YouTube’s terms.</p>

      <h2>Acceptable use</h2>
      <p>You agree not to:</p>
      <ul>
        <li>try to break, overload, or get around the security of the site, or reach staff tools you have not been given access to;</li>
        <li>copy the site’s content in bulk, or use automated tools to collect it;</li>
        <li>use the site to harass others or to break the law;</li>
        <li>share Sports+ links or streams in ways that break the rights of the people who own the content.</li>
      </ul>

      <h2>Staff</h2>
      <p>People given a staff role (News, Broadcaster or Head) may only publish content they have the right to use. We may change or remove staff access, and remove any content, at any time.</p>

      <h2>Our content and other people’s</h2>
      <p>The site’s design, logos and original writing belong to Ooferr Sports. Club names, league names, crests and other marks belong to their owners and are shown for information only, without implying any endorsement. Scores, tables and statistics may contain mistakes and may be out of date.</p>

      <h2>Suspension</h2>
      <p>We may suspend or end your access if you break these terms or put the site or other people at risk.</p>

      <h2>No guarantees</h2>
      <p>The site is provided “as is” and “as available”. To the extent the law allows, we are not liable for any loss or damage that comes from using, or not being able to use, the site.</p>

      <h2>Governing law</h2>
      <p>These terms are governed by the laws of the State of Nevada, without regard to its conflict-of-law rules. Any dispute about these terms or the site will be brought in the state or federal courts located in Clark County, Nevada, and you and we agree to those courts’ jurisdiction.</p>

      <h2>Changes</h2>
      <p>We may update these terms. If we do, we will change the date at the top of this page. Using the site after that means you accept the new terms.</p>

      <h2>Contact</h2>
      <p>Questions about these terms: <Contact />.</p>
    </div></div>
  );
}
