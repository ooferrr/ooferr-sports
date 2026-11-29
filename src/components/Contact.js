// Shows the contact email from the CONTACT_EMAIL setting (Vercel > Settings > Environment Variables).
export default function Contact() {
  const e = process.env.CONTACT_EMAIL;
  return e ? <a href={`mailto:${e}`}>{e}</a> : <b>(contact email not set yet: add CONTACT_EMAIL in your site settings)</b>;
}
