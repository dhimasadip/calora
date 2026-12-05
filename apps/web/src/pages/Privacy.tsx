import { Link } from 'react-router-dom'

export default function Privacy() {
  return (
    <main className="public-page prose-card">
      <Link className="text-action" to="/">← Back to Calora</Link>
      <p className="eyebrow">Privacy notice</p>
      <h1>Your health data stays yours.</h1>
      <p>Calora is self-hosted and stores your account, profile, food, workout, weight, and coaching data in your deployment’s PostgreSQL database.</p>

      <h2>What the AI receives</h2>
      <p>
        Calora sends your estimate or coach request and relevant profile context to your deployment’s configured AI provider.
        Coach requests can also include previous messages from the conversation and a summary of today’s logs.
        The API key remains on your server and is never exposed to the browser.
      </p>
      <p>
        The provider’s data policy governs how long it keeps this information.
        OpenAI is the default provider. See the{' '}
        <a className="text-action underline" href="https://developers.openai.com/api/docs/guides/your-data">OpenAI API data controls</a>.
      </p>

      <h2>Your control</h2>
      <p>You can edit every log and delete your account from Settings. Account deletion removes all user-owned records, including refresh sessions, reminders, cached estimates, and coaching history.</p>

      <h2>No tracking network</h2>
      <p>Calora does not include advertising, third-party analytics, or external product telemetry.</p>
      <p>For deployment-specific privacy questions, contact the self-host administrator listed in your application configuration.</p>
    </main>
  )
}
