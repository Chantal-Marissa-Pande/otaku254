import { useState } from "react";
import { askOtakuAI } from "../lib/interactions";

const questions = [
  { key: "mood", label: "What's the mood?", options: ["Hype fights 🔥", "Make me cry 😭", "Make me laugh 😂", "Chill and cosy 🍵", "Spooky 👻", "Romance 💕"] },
  { key: "length", label: "How much time do you have?", options: ["A movie", "One short season", "A few seasons", "Long-runner, I'm committed"] },
  { key: "format", label: "Sub or dub?", options: ["Sub", "Dub", "Either"] },
] as const;

/** Three quick taps, then Otaku AI builds a watchlist. */
export default function RecommendationQuiz() {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const done = questions.every((question) => answers[question.key]);

  const ask = () => askOtakuAI(
    `Build me a short anime watchlist (3 to 5 shows). Mood: ${answers.mood}. Length: ${answers.length}. Sub or dub: ${answers.format}. For each, give one line on why, and where I can watch it legally in Kenya.`,
    true,
  );

  return <section className="article-card mx-auto mt-16 max-w-3xl p-6 sm:p-8" aria-labelledby="reco-quiz-heading">
    <p className="article-kicker">Not sure what to watch?</p>
    <h2 id="reco-quiz-heading" className="mt-1 text-2xl font-extrabold">Get a watchlist in 3 taps</h2>
    {questions.map((question) => <fieldset key={question.key} className="mt-6">
      <legend className="mb-2 font-bold">{question.label}</legend>
      <div className="flex flex-wrap gap-2">
        {question.options.map((option) => <button key={option} type="button" aria-pressed={answers[question.key] === option} onClick={() => setAnswers({ ...answers, [question.key]: option })} className={`filter-chip ${answers[question.key] === option ? "active" : ""}`}>{option}</button>)}
      </div>
    </fieldset>)}
    <button type="button" disabled={!done} onClick={ask} className="primary-action mt-7 w-full sm:w-auto">✦ Ask Otaku AI for my list</button>
  </section>;
}
