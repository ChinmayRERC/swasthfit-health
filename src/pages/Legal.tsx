// Privacy policy and medical disclaimer (synopsis 5.12). Written to match what the app actually does.
import type { ReactNode } from 'react'

function Doc({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <div className="page-container">
      <header className="page-header">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
          <p>Last updated: 17 December 2026</p>
        </div>
      </header>
      <article className="activity-card" style={{ marginTop: 0, lineHeight: 1.6, maxWidth: 820 }}>{children}</article>
    </div>
  )
}

export function PrivacyPolicy() {
  return (
    <Doc eyebrow="SWASTHFIT" title="Privacy Policy">
      <p>SwasthFit is a student project (VTU mini project) built to be privacy-first. This page explains what data the app handles and where it goes.</p>

      <h2>1. Data stays on your device by default</h2>
      <p>Your profile, meals, workouts, sessions, water, steps, sleep and weight are saved in your browser's storage on your device. You can use the whole app without an account.</p>

      <h2>2. Camera and live form coaching</h2>
      <p>The AI Vision Coach tracks your body with MediaPipe running <b>inside your browser</b>. Camera video is processed on your device and is <b>not uploaded</b>, unless you turn on live voice coaching (below). Only reps, hold time, a form score and the cues shown are saved.</p>

      <h2>3. Optional cloud sync (after you sign in)</h2>
      <p>If you sign in (email link, Google or GitHub), your saved data is copied to our database on <b>Supabase</b> so you can use it on other devices. Row-Level Security ensures each account can read and change only its own rows.</p>

      <h2>4. AI features send data to Google (Gemini) and NVIDIA</h2>
      <ul>
        <li><b>Food photo recognition:</b> the photo you choose is sent to NVIDIA's AI (Nemotron) to estimate nutrition, or to Google's Gemini if NVIDIA is unavailable. We do not store the photo.</li>
        <li><b>AI form check:</b> when you tap the button, one still frame from the camera is sent to Gemini for one tip. We do not store it.</li>
        <li><b>AI Coach chat:</b> your messages, plus your profile and recent meals and workouts as context, are sent to Gemini to write the answer. We do not store the chat.</li>
        <li><b>Hands-free voice coach:</b> while it is on, your microphone audio, plus your profile and recent meals and workouts as context, is streamed to Gemini, which talks back and can log meals, water, sleep, steps and weight for you. Typed messages to the AI Coach go to the same session. During a Vision Coach form check with the voice coach on, one camera frame a second is also streamed so it can coach your form. We do not record or store the audio or frames. Tap End to turn it off.</li>
      </ul>
      <p>These features need you to be signed in. We use Google's free Gemini API tier, under which <b>Google may use what is sent to improve its products</b>. Do not share anything you would not want Google to see. Google's terms apply: <a href="https://ai.google.dev/gemini-api/terms" target="_blank" rel="noreferrer">Gemini API terms</a> and <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google privacy policy</a>. Food photos sent to NVIDIA fall under NVIDIA's API trial terms and <a href="https://www.nvidia.com/en-us/about-nvidia/privacy-policy/" target="_blank" rel="noreferrer">NVIDIA privacy policy</a>.</p>

      <h2>5. Hosting</h2>
      <p>The exercise library and its animations load directly from <b>ExerciseDB (AscendAPI)</b>, so its servers see your IP address, your exercise searches and which exercises you open. Your name, profile and logs are not sent.</p>
      <p>The app is served by <b>Vercel</b>; the database and sign-in are run by <b>Supabase</b>. All connections use HTTPS. API keys for the AI services are kept on the server, never in the app.</p>

      <h2>6. Your choices and rights</h2>
      <ul>
        <li><b>Export:</b> Profile → Export my data downloads everything stored on this device.</li>
        <li><b>Delete:</b> Profile → Clear this device removes local data; Profile → Delete my cloud data removes your synced rows.</li>
        <li>Under India's Digital Personal Data Protection Act, 2023 you may ask to access, correct or erase your data. Contact the project team through your college department.</li>
      </ul>

      <h2>7. Children</h2>
      <p>SwasthFit is meant for adults. Users under 18 should use it only with a parent or guardian's permission.</p>

      <h2>8. Security</h2>
      <p>We use HTTPS, server-side keys and per-user database rules, but no system is 100% secure. Do not store information you are not comfortable keeping in a student project.</p>
    </Doc>
  )
}

export function MedicalDisclaimer() {
  return (
    <Doc eyebrow="PLEASE READ" title="Medical Disclaimer">
      <p><b>SwasthFit is a fitness and nutrition tracking app. It is not a medical device</b> and does not diagnose, treat or prevent any disease. It is not a substitute for advice from a doctor, physiotherapist, dietitian or certified yoga teacher.</p>

      <h2>Before you start</h2>
      <p>Talk to your doctor before starting a new exercise or diet plan, especially if you have heart disease, high or low blood pressure, diabetes, a joint, back or eye condition (such as glaucoma), are pregnant or recently gave birth, or had recent surgery. The safety notes on each exercise and yoga pose are general guidance only.</p>

      <h2>During exercise</h2>
      <ul>
        <li>Stop immediately if you feel chest pain, severe breathlessness, dizziness, or sharp pain. Never push through pain.</li>
        <li>The Vision Coach judges body angles from a camera. It cannot feel pain or joint stress, and its counts and cues can be wrong.</li>
      </ul>

      <h2>AI coach and food estimates</h2>
      <ul>
        <li>AI answers can be wrong. Use your own judgement and ask a professional about anything medical.</li>
        <li>Food recognition gives estimates; real values vary a lot, especially for home-cooked Indian dishes. It cannot detect allergens.</li>
        <li>Calories burned are estimates (MET × weight × time) and tend to run high.</li>
      </ul>

      <h2>Eating and mental health</h2>
      <p>If you have, or think you may have, an eating disorder, please do not use calorie targets without guidance from a professional. If you are in distress, help is available in India:</p>
      <ul>
        <li><b>Tele-MANAS</b> (Government of India, 24×7): 14416 or 1-800-891-4416</li>
        <li><b>iCall</b> (TISS): 9152987821</li>
      </ul>
      <p>In an emergency, call <b>112</b>.</p>
    </Doc>
  )
}
