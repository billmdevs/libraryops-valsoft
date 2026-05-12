import { BookOpenCheck, LogIn, ShieldCheck, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import {
  demoLoginAction,
  emailLoginAction,
  facebookLoginAction,
  githubLoginAction,
  googleLoginAction
} from "@/app/actions";
import { demoUsers } from "@/lib/roles";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");
  const demoAuthEnabled = process.env.DEMO_AUTH === "true";
  const emailEnabled = Boolean(process.env.EMAIL_SERVER && process.env.EMAIL_FROM);
  const oauthProviders = [
    {
      id: "github",
      label: "GitHub",
      action: githubLoginAction,
      enabled: Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET)
    },
    {
      id: "google",
      label: "Google",
      action: googleLoginAction,
      enabled: Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)
    },
    {
      id: "facebook",
      label: "Facebook",
      action: facebookLoginAction,
      enabled: Boolean(process.env.AUTH_FACEBOOK_ID && process.env.AUTH_FACEBOOK_SECRET)
    }
  ].filter((provider) => provider.enabled);

  return (
    <section className="login-screen">
      <div className="login-panel">
        <p className="eyebrow">Secure online library</p>
        <h1>LibraryOps</h1>
        <p className="lede">
          A vertical SaaS interpretation of the Valsoft library assignment: authenticated users can browse the catalog,
          borrow books, return their loans, and use AI-assisted discovery while admins retain operational controls.
        </p>
        <div className="grid-3" style={{ margin: "24px 0" }}>
          <div className="panel">
            <ShieldCheck />
            <h3>Role protected</h3>
            <p className="lede">Admin and user permissions keep borrower access separate from operational controls.</p>
          </div>
          <div className="panel">
            <BookOpenCheck />
            <h3>Account-based loans</h3>
            <p className="lede">Borrowing is tied to the signed-in user account, with copy-level availability.</p>
          </div>
          <div className="panel">
            <Sparkles />
            <h3>Human-approved AI</h3>
            <p className="lede">AI helps with catalog enrichment and collection insights without bypassing permissions.</p>
          </div>
        </div>
        {oauthProviders.length ? (
          <div className="oauth-stack">
            {oauthProviders.map((provider) => (
              <form action={provider.action} key={provider.id}>
                <button className="primary-button oauth-button" type="submit">
                  <LogIn size={18} />
                  Continue with {provider.label}
                </button>
              </form>
            ))}
          </div>
        ) : (
          <div className="panel">
            <h3>OAuth is not configured yet</h3>
            <p className="lede">Add provider credentials for GitHub, Google, or Facebook to enable secure login.</p>
          </div>
        )}

        {emailEnabled ? (
          <form action={emailLoginAction} className="email-login-form">
            <label>
              Work email
              <input name="email" type="email" placeholder="p.simpson@valsoftcorp.com" required />
            </label>
            <button className="secondary-button" type="submit">
              <LogIn size={18} />
              Continue with email
            </button>
          </form>
        ) : null}

        {demoAuthEnabled ? (
          <div className="demo-login-panel">
            <p className="eyebrow">Local demo fallback</p>
            <div className="login-actions">
              {demoUsers.map((user) => (
                <form action={demoLoginAction} key={user.email}>
                  <input type="hidden" name="email" value={user.email} />
                  <button className="secondary-button" type="submit">
                    Continue as {user.role.toLowerCase()}
                  </button>
                </form>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
